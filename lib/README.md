# PromQL TextMate grammar library

This directory contains the reusable PromQL TextMate grammars, separate from
the preview app.

- `syntaxes/promql.tmLanguage.json` defines the standalone `source.promql`
  grammar and its token scopes.
- The `syntaxes/promql-*.tmLanguage.json` injection files embed PromQL in host
  languages. Each declares an injection `scopeName` and `injectionSelector`,
  then includes `source.promql` for the expression content.

To add a rule, edit the standalone grammar's `patterns` or `repository`.
Use `match` for a single token and `begin`/`end` for a multi-line region.
Assign meaningful TextMate scopes so editor themes can color tokens
consistently. For an embedded language, add a separate injection grammar
targeting the host grammar scope; avoid rewriting the host grammar itself.

An editor extension loads these JSON grammars through its TextMate registry.
For VS Code, declare each grammar under `contributes.grammars` in the
extension's `package.json`, using the grammar's `scopeName` and file path.
Injections also need `injectTo` for the host scope. The root README includes a
minimal VS Code contribution example. The local preview uses
`vscode-textmate` to register the same grammar files against upstream host
grammars.

These are experimental grammars. The host-language injection triggers are
heuristics and do not parse Prometheus rule files or host languages fully.
