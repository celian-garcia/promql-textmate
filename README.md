# PromQL TextMate Grammar

Experimental TextMate grammar and host-language injections for PromQL. This
prototype is for assessing whether the look and feel is acceptable and whether
highlighting PromQL in these contexts would be useful; it is not production
ready or official GitHub support.

The YAML injection highlights unquoted inline and block-scalar values
following any YAML `expr:` key. It does not yet verify that the key belongs to
a Prometheus alerting or recording rule. Separate feasibility demos inject
PromQL into simple `expr = "..."` assignments in Go, Python, and Rust, and the
`"expr": "..."` property in JSON. These triggers are deliberately heuristic;
they are not complete host-language parsers.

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
`http://127.0.0.1:4173`.

## Where TextMate is used

TextMate is a grammar format that assigns token scopes, which consumers use for
syntax highlighting and related editor features. VS Code uses TextMate
grammars for syntax tokenization, and many other editors and IDEs have adopted
the format. On GitHub, Linguist detects languages and selects third-party
grammars for syntax highlighting; adding PromQL support there would require
acceptance into Linguist's grammar catalog. This prototype does not itself add
GitHub support.

- [VS Code syntax highlighting guide](https://code.visualstudio.com/api/language-extensions/syntax-highlight-guide)
- [GitHub code highlighting documentation](https://docs.github.com/en/get-started/writing-on-github/working-with-advanced-formatting/creating-and-highlighting-code-blocks)
- [Linguist grammar catalog](https://github.com/github-linguist/linguist/blob/main/vendor/README.md)

Tests tokenize all five host languages with `vscode-textmate` and minimal host
grammars. They verify the local injection behavior, but do not replace
validation with Linguist's grammar compiler and bundled host grammars.
