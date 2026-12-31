import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import oniguruma from "vscode-oniguruma";
import vscodeTextmate from "vscode-textmate";

const { Registry } = vscodeTextmate;

const here = path.dirname(fileURLToPath(import.meta.url));
const textmate = path.join(here, "../syntaxes");

await oniguruma.loadWASM(
  readFileSync(
    new URL("../node_modules/vscode-oniguruma/release/onig.wasm", import.meta.url)
  )
);

const grammars = new Map([
  [
    "source.yaml",
    {
      scopeName: "source.yaml",
      patterns: [
        {
          name: "meta.mapping.value.yaml",
          match: "^[\\t ]*[^:#]+:[\\t ]*.*$"
        }
      ]
    }
  ],
  [
    "source.promql",
    JSON.parse(readFileSync(path.join(textmate, "promql.tmLanguage.json"), "utf8"))
  ],
  [
    "injection.promql.yaml",
    JSON.parse(
      readFileSync(path.join(textmate, "promql-yaml-injection.tmLanguage.json"), "utf8")
    )
  ]
]);

const registry = new Registry({
  onigLib: Promise.resolve({
    createOnigScanner: oniguruma.createOnigScanner,
    createOnigString: oniguruma.createOnigString
  }),
  loadGrammar: async (scopeName) => grammars.get(scopeName) ?? null,
  getInjections: (scopeName) =>
    scopeName === "source.yaml" ? ["injection.promql.yaml"] : []
});

const grammar = await registry.loadGrammar("source.yaml");

function tokenize(source) {
  let state = null;
  return source.split("\n").map((line) => {
    const result = grammar.tokenizeLine(line, state);
    state = result.ruleStack;
    return result.tokens.map((token) => ({
      text: line.slice(token.startIndex, token.endIndex),
      scopes: token.scopes
    }));
  });
}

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
