import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import oniguruma from "vscode-oniguruma";
import vscodeTextmate from "vscode-textmate";

const { Registry } = vscodeTextmate;
const here = path.dirname(fileURLToPath(import.meta.url));
const syntaxes = path.join(here, "../syntaxes");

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
    JSON.parse(readFileSync(path.join(syntaxes, "promql.tmLanguage.json"), "utf8"))
  ],
  [
    "injection.promql.yaml",
    JSON.parse(
      readFileSync(path.join(syntaxes, "promql-yaml-injection.tmLanguage.json"), "utf8")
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
if (!grammar) {
  throw new Error("Could not load the local YAML TextMate grammar.");
}

export function tokenizeYaml(source) {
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
