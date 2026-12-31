# PromQL TextMate Grammar

Experimental TextMate grammar and YAML injection for PromQL, intended as a
starting point for GitHub Linguist support.

The injection currently highlights unquoted inline and block-scalar values
following any YAML `expr:` key. It does not yet verify that the key belongs to
a Prometheus alerting or recording rule. Quoted YAML values and Go strings are
not handled.

## Development

```sh
npm ci
npm test
npm run preview
```

The preview is served at `http://127.0.0.1:4173`.

Tests tokenize YAML with `vscode-textmate` and a minimal host grammar. They
verify injection behavior, but do not replace validation with Linguist's
grammar compiler and bundled YAML grammar.
