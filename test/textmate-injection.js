import assert from "node:assert/strict";
import test from "node:test";
import { tokenize } from "../src/tokenize.js";

test("injects PromQL into inline alerting and recording rule expr values", () => {
  const lines = tokenize([
    "groups:",
    "  - name: example",
    "    rules:",
    "      - alert: HighRequestRate",
    "        expr: sum by (job) (rate(http_requests_total[5m])) > 5",
    "      - record: job:http_requests:rate5m",
    "        expr: sum by (job) (rate(http_requests_total[5m]))"
  ].join("\n"));

  for (const index of [4, 6]) {
    const tokens = lines[index];
    assert.ok(
      tokens.some(({ scopes }) => scopes.includes("meta.embedded.promql")),
      JSON.stringify(tokens)
    );
    assert.ok(tokens.some(({ text, scopes }) =>
      text.includes("rate") && scopes.includes("support.function.promql")
    ));
    assert.ok(tokens.some(({ text, scopes }) =>
      text.includes("5m") && scopes.includes("constant.numeric.duration.promql")
    ));
  }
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

  assert.ok(lines[0].some(({ text, scopes }) =>
    text === "groups" && scopes.includes("entity.name.tag.yaml")
  ));
  assert.ok(lines[1].some(({ text, scopes }) =>
    text.includes("-") && scopes.includes("punctuation.definition.sequence-item.yaml")
  ));
  assert.ok(lines[1].some(({ text, scopes }) =>
    text === "alert" && scopes.includes("entity.name.tag.yaml")
  ));
});

test("injects PromQL into expr strings in Go, Python, JSON, and Rust", () => {
  const examples = [
    ["source.go", 'var description = "ordinary string"\nexpr := "sum by (job) (rate(http_requests_total[5m]))"', 0],
    ["source.python", 'description = "ordinary string"\nexpr = "sum by (job) (rate(http_requests_total[5m]))"', 0],
    ["source.json", '{\n  "description": "ordinary string",\n  "expr": "sum by (job) (rate(http_requests_total[5m]))"\n}', 1],
    ["source.rust", 'let description = "ordinary string";\nlet expr = "sum by (job) (rate(http_requests_total[5m]))";', 0]
  ];

  for (const [scopeName, source, ordinaryLine] of examples) {
    const lines = tokenize(source, scopeName);
    const tokens = lines.flat();

    assert.ok(tokens.some(({ scopes }) => scopes.includes("meta.embedded.promql")), scopeName);
    assert.ok(tokens.some(({ text, scopes }) =>
      text.includes("rate") && scopes.includes("support.function.promql")
    ), scopeName);
    assert.ok(
      !lines[ordinaryLine].some(({ scopes }) => scopes.includes("meta.embedded.promql")),
      scopeName
    );
  }
});
