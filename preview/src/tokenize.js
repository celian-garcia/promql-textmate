import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import go from "@shikijs/langs/go";
import javascript from "@shikijs/langs/javascript";
import json from "@shikijs/langs/json";
import python from "@shikijs/langs/python";
import rust from "@shikijs/langs/rust";
import yaml from "@shikijs/langs/yaml";
import oniguruma from "vscode-oniguruma";
import vscodeTextmate from "vscode-textmate";

const { Registry } = vscodeTextmate;
const here = path.dirname(fileURLToPath(import.meta.url));
const syntaxes = path.join(here, "../../lib/syntaxes");
const hostGrammars = new Map(
  [yaml, go, javascript, python, json, rust]
    .flat()
    .map((grammar) => [grammar.scopeName, grammar])
);

await oniguruma.loadWASM(
  readFileSync(
    new URL("../../node_modules/vscode-oniguruma/release/onig.wasm", import.meta.url)
  )
);

export const injections = new Map([
  [
    "source.yaml",
    { scope: "injection.promql.yaml", file: "promql-yaml-injection.tmLanguage.json" }
  ],
  [
    "source.go",
    { scope: "injection.promql.go", file: "promql-go.injection.tmLanguage.json" }
  ],
  [
    "source.python",
    { scope: "injection.promql.python", file: "promql-python.injection.tmLanguage.json" }
  ],
  [
    "source.json",
    { scope: "injection.promql.json", file: "promql-json.injection.tmLanguage.json" }
  ],
  [
    "source.rust",
    { scope: "injection.promql.rust", file: "promql-rust.injection.tmLanguage.json" }
  ]
]);

const injectionScopes = new Map(
  [...injections].map(([hostScope, injection]) => [hostScope, [injection.scope]])
);
export const grammars = new Map(hostGrammars);
grammars.set(
  "source.promql",
  JSON.parse(readFileSync(path.join(syntaxes, "promql.tmLanguage.json"), "utf8"))
);

for (const injection of injections.values()) {
  grammars.set(
    injection.scope,
    JSON.parse(readFileSync(path.join(syntaxes, injection.file), "utf8"))
  );
}

const registry = new Registry({
  onigLib: Promise.resolve({
    createOnigScanner: oniguruma.createOnigScanner,
    createOnigString: oniguruma.createOnigString
  }),
  loadGrammar: async (scopeName) => grammars.get(scopeName) ?? null,
  getInjections: (scopeName) => injectionScopes.get(scopeName) ?? []
});

const loadedGrammars = new Map();
for (const scopeName of hostGrammars.keys()) {
  const grammar = await registry.loadGrammar(scopeName);
  if (!grammar) {
    throw new Error(`Could not load the local ${scopeName} TextMate grammar.`);
  }
  loadedGrammars.set(scopeName, grammar);
}

export function tokenize(source, scopeName = "source.yaml") {
  const grammar = loadedGrammars.get(scopeName);
  if (!grammar) {
    throw new Error(`No local TextMate host grammar for ${scopeName}.`);
  }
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
