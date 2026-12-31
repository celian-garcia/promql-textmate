# PromQL TextMate

An experimental TextMate grammar library for PromQL and a separate preview app.
The experiment is for assessing whether highlighting PromQL in these contexts
is useful; it is not production-ready or official GitHub support.

The YAML preview pairs one inline `expr:` with a longer block-scalar query;
the JSON rule configuration sits beside it with the inline expression. Go,
Python, and Rust show the longer query within surrounding code, with Go
comments. The YAML injection matches any `expr:` key and does not yet verify
that it belongs to a Prometheus alerting or recording rule. These
host-language triggers are deliberately heuristic, not complete parsers.

## Preview

Once GitHub Pages is enabled for this repository, the live preview is available
at <https://celian-garcia.github.io/promql-textmate/>.

The `Deploy GitHub Pages` workflow builds the static page and deploys it after
each push to `main`. For local development:

```sh
npm ci
npm test
npm run preview
```

The local preview shows YAML, Go, Python, JSON, and Rust examples at
`http://127.0.0.1:4173`. Each example card has its own **Text | Code** switch.
Text shows the highlighted sample; Code shows syntax-colored JavaScript with
that sample's source, TextMate tokenization, HTML escaping, scope-to-color
mapping, and DOM rendering. Preview code lives under `preview/`, its npm
dependencies are declared at the repository root, and the reusable PromQL
grammars live under `lib/syntaxes/`.

The preview loads real TextMate grammars for YAML, Go, JavaScript, Python,
JSON, and Rust from Shiki's `@shikijs/langs` package. The PromQL grammar and
host-language injections in `lib/syntaxes/` are the grammars developed here.

## Creating and importing the grammar

A TextMate grammar is JSON (commonly `.tmLanguage.json`) that declares a
`scopeName` and tokenization `patterns`. A pattern can match a token and assign
a scope, or use `begin`/`end` to describe a multi-line construct. Shared rules
belong in `repository` and can be referenced with `#rule-name`. For example:

```json
{
  "scopeName": "source.promql",
  "patterns": [
    { "match": "\\b(rate|sum|count)\\b", "name": "support.function.promql" }
  ]
}
```

An injection is a separate grammar with its own scope, an `injectionSelector`
for the host grammar, and patterns that include `source.promql`. The files in
`lib/syntaxes/` show this for YAML `expr:` values and string expressions in Go,
Python, JSON, and Rust.

To load the grammar in an editor, register `source.promql` with a TextMate
engine. In VS Code, an extension declares its grammar in `package.json`:

```json
{
  "contributes": {
    "grammars": [
      {
        "scopeName": "source.promql",
        "path": "./lib/syntaxes/promql.tmLanguage.json",
        "language": "promql"
      },
      {
        "scopeName": "injection.promql.yaml",
        "path": "./lib/syntaxes/promql-yaml-injection.tmLanguage.json",
        "injectTo": ["source.yaml"]
      }
    ]
  }
}
```

The extension also declares a `promql` language id and file extensions for
standalone PromQL files. For other TextMate engines, register the grammar and
injection with their equivalent API. `lib/README.md` describes the library
contents and the injection setup; the preview's `vscode-textmate` registry in
`preview/src/tokenize.js` is a working in-repo loading example.

## Where TextMate is used

TextMate is a grammar format that assigns token scopes, which consumers use for
syntax highlighting and related editor features. VS Code uses TextMate
grammars for syntax tokenization. IntelliJ IDEA also supports TextMate grammars
through its bundled TextMate Bundles plugin, including imported VS Code
extensions. The files here would need to be packaged as a compatible bundle;
the preview does not demonstrate or validate IntelliJ injection support.

The separate [PromQL for IntelliJ plugin](https://github.com/celian-garcia/promql-intellij)
provides experimental highlighting for `.promql` files and Prometheus YAML
rules. It uses its own Kotlin lexer and IntelliJ language injection, **not**
the TextMate grammar in this repository.

On GitHub, Linguist detects languages and selects third-party grammars for
syntax highlighting; adding PromQL support there would require acceptance into
Linguist's grammar catalog. This prototype does not itself add GitHub support.

- [VS Code syntax highlighting guide](https://code.visualstudio.com/api/language-extensions/syntax-highlight-guide)
- [IntelliJ IDEA TextMate bundles](https://www.jetbrains.com/help/idea/textmate.html)
- [GitHub code highlighting documentation](https://docs.github.com/en/get-started/writing-on-github/working-with-advanced-formatting/creating-and-highlighting-code-blocks)
- [Linguist grammar catalog](https://github.com/github-linguist/linguist/blob/main/vendor/README.md)

Tests tokenize all five host languages with their bundled TextMate grammars
and `vscode-textmate`. They verify the local injection behavior, but do not
replace validation with Linguist's grammar compiler and bundled host grammars.
