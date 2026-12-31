import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmdirSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { runInNewContext } from "node:vm";
import { createPreviewPage, renderCall } from "../src/preview-page.js";
import { tokenize } from "../src/tokenize.js";

test("injects inline and long block-scalar alerting and recording rule expr values", () => {
  const lines = tokenize([
    "groups:",
    "  - name: example",
    "    rules:",
    "      - alert: HighRequestRate",
    "        expr: sum by (job) (rate(http_requests_total[5m])) > 5",
    "      - record: job:http_requests:rate5m",
    "        expr: |",
    "          histogram_quantile(",
    "            0.99,",
    "            sum by (le, cluster, service) (",
    "              rate(http_request_duration_seconds_bucket[5m])",
    "            )",
    "          )"
  ].join("\n"));

  assert.ok(lines[4].some(({ scopes }) => scopes.includes("meta.embedded.promql")));
  assert.ok(lines[4].some(({ text, scopes }) =>
    text.includes("rate") && scopes.includes("support.function.promql")
  ));
  const multilineTokens = lines.slice(7).flat();
  assert.ok(multilineTokens.some(({ scopes }) => scopes.includes("meta.embedded.promql")));
  assert.ok(multilineTokens.some(({ text, scopes }) =>
    text.includes("histogram_quantile") && scopes.includes("support.function.promql")
  ));
  assert.ok(multilineTokens.some(({ text, scopes }) =>
    text.includes("5m") && scopes.includes("constant.numeric.duration.promql")
  ));
});

test("keeps a block-scalar expr value injected until the next YAML key", () => {
  const lines = tokenize([
    "groups:",
    "  - name: example",
    "    rules:",
    "      - alert: HighRequestRate",
    "        expr: |",
    "          sum by (job) (",
    "            rate(http_requests_total[5m])",
    "          )",
    "        labels:",
    "          severity: warning"
  ].join("\n"));

  assert.ok(lines[5].some(({ scopes }) => scopes.includes("meta.embedded.promql")));
  assert.ok(lines[6].some(({ text, scopes }) =>
    text.includes("rate") && scopes.includes("support.function.promql")
  ));
  assert.ok(lines[7].some(({ scopes }) => scopes.includes("meta.embedded.promql")));
  assert.ok(!lines[8].some(({ scopes }) => scopes.includes("meta.embedded.promql")));
  assert.ok(!lines[9].some(({ scopes }) => scopes.includes("meta.embedded.promql")));
});

test("ends block-scalar injection at a less-indented rule", () => {
  const lines = tokenize([
    "groups:",
    "  - name: example",
    "    rules:",
    "      - alert: First",
    "        expr: |",
    "          rate(up[5m])",
    "      - alert: Second",
    "        expr: up == 0"
  ].join("\n"));

  assert.ok(lines[5].some(({ scopes }) => scopes.includes("meta.embedded.promql")));
  assert.ok(!lines[6].some(({ scopes }) => scopes.includes("meta.embedded.promql")));
  assert.ok(lines[7].some(({ scopes }) => scopes.includes("meta.embedded.promql")));
});

test("highlights single-quoted and raw PromQL strings and extended syntax", () => {
  const lines = tokenize([
    "expr: |",
    "  double_exponential_smoothing(metric{a='one', b=`two`}[5m], 0.1, 0.2)",
    "  anchored"
  ].join("\n"));
  const tokens = lines.flat();
  for (const [text, scope] of [
    ["double_exponential_smoothing", "support.function.promql"],
    ["one", "string.quoted.single.promql"],
    ["two", "string.quoted.other.raw.promql"],
    ["anchored", "keyword.control.promql"]
  ]) {
    assert.ok(tokens.some((token) => token.text.includes(text) && token.scopes.includes(scope)));
  }
});

test("does not inject ordinary YAML values or quoted expr values yet", () => {
  const lines = tokenize([
    "query: sum(rate(http_requests_total[5m]))",
    'expr: "sum(rate(http_requests_total[5m]))"'
  ].join("\n"));

  for (const line of lines) {
    assert.ok(!line.some(({ scopes }) => scopes.includes("meta.embedded.promql")));
  }
});

test("highlights YAML mapping keys and sequence markers", () => {
  const lines = tokenize([
    "groups:",
    "  - alert: HighRequestRate"
  ].join("\n"));

  assert.ok(lines[0].some(({ scopes }) => scopes.includes("entity.name.tag.yaml")));
  assert.ok(lines[1].some(({ text, scopes }) =>
    text.includes("-") && scopes.includes("punctuation.definition.block.sequence.item.yaml")
  ));
  assert.ok(lines[1].some(({ scopes }) => scopes.includes("entity.name.tag.yaml")));
});

test("injects long multiline PromQL in Go, Python, JSON, and Rust", () => {
  const longPromql = [
    "histogram_quantile(",
    "  0.99,",
    "  sum by (le, cluster, service) (",
    "    rate(http_request_duration_seconds_bucket[5m])",
    "  )",
    ")"
  ];
  const examples = [
    [
      "source.go",
      [
        "package main",
        "func main() {",
        '  message := "ordinary string"',
        "  // A Go comment before the multiline PromQL expression.",
        "  expr := `",
        ...longPromql.map((line) => `    ${line}`),
        "  `",
        "}"
      ].join("\n"),
      2
    ],
    [
      "source.python",
      [
        'message = "ordinary string"',
        "expr = \"\"\"",
        ...longPromql.map((line) => `    ${line}`),
        "\"\"\""
      ].join("\n"),
      0
    ],
    [
      "source.json",
      [
        "{",
        '  "message": "ordinary string",',
        `  "expr": ${JSON.stringify(longPromql.join("\n"))}`,
        "}"
      ].join("\n"),
      1
    ],
    [
      "source.rust",
      [
        'let message = "ordinary string";',
        "let expr = r#\"",
        ...longPromql.map((line) => `    ${line}`),
        "\"#;"
      ].join("\n"),
      0
    ]
  ];

  for (const [scopeName, source, ordinaryLine] of examples) {
    const lines = tokenize(source, scopeName);
    const tokens = lines.flat();

    assert.ok(tokens.some(({ scopes }) => scopes.includes("meta.embedded.promql")), scopeName);
    assert.ok(tokens.some(({ text, scopes }) =>
      text.includes("histogram_quantile") && scopes.includes("support.function.promql")
    ), scopeName);
    assert.ok(tokens.some(({ text, scopes }) =>
      text.includes("5m") && scopes.includes("constant.numeric.duration.promql")
    ), scopeName);
    assert.ok(
      !lines[ordinaryLine].some(({ scopes }) => scopes.includes("meta.embedded.promql")),
      scopeName
    );
    if (scopeName === "source.go") {
      assert.ok(lines[3].some(({ scopes }) =>
        scopes.includes("comment.line.double-slash.go")
      ));
    }
  }
});

test("keeps single-line expr string injections available in code languages", () => {
  const examples = [
    ["source.go", 'expr := "sum by (job) (rate(http_requests_total[5m]))"'],
    ["source.python", 'expr = "sum by (job) (rate(http_requests_total[5m]))"'],
    ["source.json", '{"expr": "sum by (job) (rate(http_requests_total[5m]))"}'],
    ["source.rust", 'let expr = "sum by (job) (rate(http_requests_total[5m]))";']
  ];

  for (const [scopeName, source] of examples) {
    const tokens = tokenize(source, scopeName).flat();
    assert.ok(tokens.some(({ scopes }) => scopes.includes("meta.embedded.promql")), scopeName);
    assert.ok(tokens.some(({ text, scopes }) =>
      text.includes("rate") && scopes.includes("support.function.promql")
    ), scopeName);
  }
});

test("each sample card switches independently between Text and Code", () => {
  const html = createPreviewPage();
  const script = html.match(/<script>\s*([\s\S]*?)\s*<\/script>/)?.[1];
  assert.ok(script);

  const cards = Array.from({ length: 5 }, () => {
    const buttons = ["text", "code"].map((view) => ({
      dataset: { cardView: view },
      pressed: view === "text",
      addEventListener(_type, listener) {
        this.listener = listener;
      },
      setAttribute(_name, value) {
        this.pressed = value === "true";
      }
    }));
    const panels = ["text", "code"].map((view) => ({
      dataset: { cardPanel: view },
      hidden: view === "code"
    }));

    return {
      buttons,
      panels,
      querySelectorAll(selector) {
        return selector === "[data-card-view]" ? buttons : panels;
      }
    };
  });

  runInNewContext(script, {
    document: {
      querySelectorAll: (selector) => {
        assert.equal(selector, "[data-example-card]");
        return cards;
      }
    }
  });

  cards[0].buttons[1].listener();
  assert.equal(cards[0].buttons[0].pressed, false);
  assert.equal(cards[0].buttons[1].pressed, true);
  assert.equal(cards[0].panels[0].hidden, true);
  assert.equal(cards[0].panels[1].hidden, false);
  assert.equal(cards[1].buttons[0].pressed, true);
  assert.equal(cards[1].panels[0].hidden, false);

  assert.equal((html.match(/data-card-view="text"/g) ?? []).length, 5);
  assert.equal((html.match(/class="shiki github-dark"/g) ?? []).length, 10);
  for (const card of html.split('<article class="example-card"').slice(1)) {
    const textPanel = card.split('data-card-panel="code"')[0];
    assert.match(textPanel, /<span style="color:#79B8FF">\s*rate<\/span>/);
  }
});

test("each short Shiki example runs and highlights embedded PromQL", () => {
  const examples = [
    ["source.yaml", "expr: sum(rate(http_requests_total[5m]))"],
    ["source.json", '{"expr": "sum(rate(http_requests_total[5m]))"}'],
    ["source.go", 'expr := "sum(rate(http_requests_total[5m]))"'],
    ["source.python", 'expr = "sum(rate(http_requests_total[5m]))"'],
    ["source.rust", 'let expr = "sum(rate(http_requests_total[5m]))";']
  ];

  for (const [scope, source] of examples) {
    const directory = mkdtempSync(path.join(tmpdir(), "promql-textmate-"));
    const exampleFile = path.join(directory, "example");
    try {
      writeFileSync(exampleFile, source);
      const code = renderCall(scope).replace(
        /"example\.[^"]+"/,
        JSON.stringify(exampleFile)
      );
      const html = execFileSync(process.execPath, ["--input-type=module", "-e", code], {
        encoding: "utf8"
      });
      assert.match(html, /<span style="color:#79B8FF">rate<\/span>/, scope);
    } finally {
      unlinkSync(exampleFile);
      rmdirSync(directory);
    }
  }
});
