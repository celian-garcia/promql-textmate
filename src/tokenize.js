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

function codeGrammar(scopeName, language, keywords, comment) {
  return {
    scopeName,
    patterns: [
      { name: `comment.line.${language}`, match: comment },
      {
        name: `keyword.control.${language}`,
        match: `\\b(?:${keywords})\\b`
      },
      {
        name: `string.quoted.double.${language}`,
        begin: "\"",
        end: "\"",
        patterns: [
          {
            name: `constant.character.escape.${language}`,
            match: "\\\\."
          }
        ]
      },
      {
        name: `keyword.operator.assignment.${language}`,
        match: ":=|="
      },
      {
        name: `variable.other.${language}`,
        match: "\\b[A-Za-z_][A-Za-z0-9_]*\\b"
      },
      {
        name: `punctuation.${language}`,
        match: "[{}()\\[\\],.;]"
      }
    ]
  };
}

const hostGrammars = new Map([
  [
    "source.yaml",
    {
      scopeName: "source.yaml",
      patterns: [
        { include: "#comment" },
        {
          match: "^([\\t ]*)(-[\\t ]*)?([^:#\\t ][^:]*?)(:)(?=[\\t ]|$)",
          captures: {
            "2": { name: "punctuation.definition.sequence-item.yaml" },
            "3": { name: "entity.name.tag.yaml" },
            "4": { name: "punctuation.separator.key-value.yaml" }
          }
        },
        {
          match: "^([\\t ]*)(-)[\\t ]+",
          captures: {
            "2": { name: "punctuation.definition.sequence-item.yaml" }
          }
        },
        { include: "#quoted-string" },
        { include: "#constant" },
        { include: "#number" },
        { include: "#plain-scalar" }
      ],
      repository: {
        comment: {
          name: "comment.line.number-sign.yaml",
          match: "#.*$"
        },
        "quoted-string": {
          name: "string.quoted.double.yaml",
          begin: "\"",
          end: "\"",
          patterns: [
            {
              name: "constant.character.escape.yaml",
              match: "\\\\."
            }
          ]
        },
        constant: {
          name: "constant.language.yaml",
          match: "\\b(?:true|false|null|~)\\b"
        },
        number: {
          name: "constant.numeric.yaml",
          match: "\\b[-+]?(?:[0-9]+(?:\\.[0-9]*)?|\\.[0-9]+)(?:[eE][-+]?[0-9]+)?\\b"
        },
        "plain-scalar": {
          name: "string.unquoted.plain.yaml",
          match: "[^\\s#][^#]*"
        }
      }
    }
  ],
  [
    "source.go",
    codeGrammar(
      "source.go",
      "go",
      "package|import|func|var|const|return|if|else|for|range|type|struct|interface|defer",
      "//.*$"
    )
  ],
  [
    "source.js",
    codeGrammar(
      "source.js",
      "js",
      "import|from|const|let|var|function|return|if|else|for|while|new|true|false|null|undefined",
      "//.*$"
    )
  ],
  [
    "source.python",
    codeGrammar(
      "source.python",
      "python",
      "def|class|import|from|return|if|else|for|in|while|async|await|pass|True|False|None",
      "#.*$"
    )
  ],
  [
    "source.rust",
    codeGrammar(
      "source.rust",
      "rust",
      "fn|let|mut|pub|use|mod|return|if|else|for|while|struct|enum|impl|match|const|static",
      "//.*$"
    )
  ],
  [
    "source.json",
    {
      scopeName: "source.json",
      patterns: [
        { include: "#string" },
        { include: "#constant" },
        { include: "#number" },
        { include: "#punctuation" }
      ],
      repository: {
        string: {
          name: "string.quoted.double.json",
          begin: "\"",
          end: "\"",
          patterns: [
            {
              name: "constant.character.escape.json",
              match: "\\\\."
            }
          ]
        },
        constant: {
          name: "constant.language.json",
          match: "\\b(?:true|false|null)\\b"
        },
        number: {
          name: "constant.numeric.json",
          match: "\\b-?[0-9]+(?:\\.[0-9]+)?(?:[eE][+-]?[0-9]+)?\\b"
        },
        punctuation: {
          name: "punctuation.json",
          match: "[{}\\[\\],:]"
        }
      }
    }
  ]
]);

const injections = new Map([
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
const grammars = new Map(hostGrammars);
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
