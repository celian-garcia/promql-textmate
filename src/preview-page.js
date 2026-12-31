import { tokenize } from "./tokenize.js";

const examples = [
  {
    title: "Prometheus YAML rules",
    scope: "source.yaml",
    source: [
      "groups:",
      "  - name: example",
      "    rules:",
      "      - alert: HighRequestRate",
      "        expr: sum by (job) (rate(http_requests_total[5m])) > 5",
      "      - record: job:http_requests:rate5m",
      "        expr: |",
      "          sum by (job) (",
      "            rate(http_requests_total[5m])",
      "          )",
      "        labels:",
      "          severity: warning"
    ].join("\n")
  },
  {
    title: "Go",
    scope: "source.go",
    source: [
      "package main",
      "",
      "func main() {",
      '  expr := "sum by (job) (rate(http_requests_total[5m]))"',
      "}"
    ].join("\n")
  },
  {
    title: "Python",
    scope: "source.python",
    source: [
      'description = "ordinary string"',
      'expr = "sum by (job) (rate(http_requests_total[5m]))"'
    ].join("\n")
  },
  {
    title: "JSON",
    scope: "source.json",
    source: [
      "{",
      '  "description": "ordinary string",',
      '  "expr": "sum by (job) (rate(http_requests_total[5m]))"',
      "}"
    ].join("\n")
  },
  {
    title: "Rust",
    scope: "source.rust",
    source: [
      'let description = "ordinary string";',
      'let expr = "sum by (job) (rate(http_requests_total[5m]))";'
    ].join("\n")
  }
];

function escapeHtml(text) {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

function colorForScope(scopes) {
  const scope = scopes.at(-1) ?? "";

  if (scope.includes("comment")) return "#8b949e";
  if (scope.includes("keyword.operator.aggregate") || scope.includes("keyword.control")) return "#ff7b72";
  if (scope.includes("support.function")) return "#d2a8ff";
  if (scope.includes("constant.numeric") || scope.includes("constant.language")) return "#79c0ff";
  if (scope.includes("string")) return "#a5d6ff";
  if (scope.includes("variable.other")) return "#ffa657";
  if (scope.includes("entity.name.tag")) return "#7ee787";
  if (scope.includes("keyword.operator")) return "#ff7b72";
  return "#e6edf3";
}

function render(source, scopeName) {
  return tokenize(source, scopeName).map((tokens) =>
    tokens.map(({ text, scopes }) => {
      const scope = scopes.at(-1) ?? "";
      return `<span style="color:${colorForScope(scopes)}" title="${escapeHtml(scope)}">${escapeHtml(text)}</span>`;
    }).join("")
  ).join("\n");
}

export function createPreviewPage() {
  const cards = examples.map(({ title, source, scope }) => `
  <section>
    <h2>${title}</h2>
    <pre><code>${render(source, scope)}</code></pre>
  </section>`).join("");

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>PromQL TextMate preview</title>
  <style>
    :root { color-scheme: dark; font: 14px/1.6 ui-monospace, SFMono-Regular, Menlo, monospace; background: #0d1117; color: #e6edf3; }
    body { max-width: 1000px; margin: 40px auto; padding: 0 24px; }
    h1 { font: 600 22px/1.3 system-ui, sans-serif; }
    h2 { margin: 28px 0 8px; font: 600 16px/1.4 system-ui, sans-serif; }
    h3 { margin: 0 0 6px; font: 600 14px/1.4 system-ui, sans-serif; }
    p { color: #8b949e; font: 14px/1.5 system-ui, sans-serif; }
    a { color: #58a6ff; }
    pre { overflow: auto; margin: 8px 0 24px; padding: 22px; border: 1px solid #30363d; border-radius: 8px; background: #161b22; }
    span { white-space: pre; }
    .contexts { display: grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); gap: 16px; margin: 24px 0 32px; }
    .context { padding: 16px; border: 1px solid #30363d; border-radius: 8px; background: #161b22; }
    .context p { margin: 0; }
    .legend { display: flex; flex-wrap: wrap; gap: 12px 24px; margin-top: 20px; font: 13px system-ui, sans-serif; }
    .legend span { white-space: normal; }
    .note { margin-top: 24px; padding: 12px 16px; border-left: 3px solid #d29922; background: #161b22; }
  </style>
</head>
<body>
  <h1>PromQL TextMate injection preview</h1>
  <p>Experimental examples inject PromQL into YAML <code>expr:</code> values and simple <code>expr = "..."</code> assignments/properties. Hover a token to see its TextMate scope.</p>
  <p class="note"><strong>Experiment only:</strong> this preview is meant to assess whether the look and feel is acceptable and whether PromQL highlighting in these contexts would be useful. It is not production-ready or official GitHub support.</p>
  <h2>Where TextMate grammars are used</h2>
  <p>TextMate is a grammar format for identifying token scopes; editors and code-hosting tools consume those scopes for highlighting. It is a widely reused format, not a single editor or a guarantee of support everywhere.</p>
  <div class="contexts">
    <article class="context">
      <h3>Editors and IDEs</h3>
      <p><a href="https://code.visualstudio.com/api/language-extensions/syntax-highlight-guide">VS Code uses TextMate grammars</a> for syntax tokenization, and many other editors and IDEs have adopted the format. Themes use token scopes to choose colors; embedded-language scopes can also support editor behaviors.</p>
    </article>
    <article class="context">
      <h3>GitHub code views</h3>
      <p><a href="https://docs.github.com/en/get-started/writing-on-github/working-with-advanced-formatting/creating-and-highlighting-code-blocks">GitHub uses Linguist</a> to detect languages and select third-party grammars for syntax highlighting. <a href="https://github.com/github-linguist/linguist/blob/main/vendor/README.md">Linguist's grammar catalog</a> is the relevant path for proposing a grammar; this prototype is not yet supported by GitHub.</p>
    </article>
    <article class="context">
      <h3>Embedded expressions</h3>
      <p>Injection grammars can apply one language's scopes inside another language's file. The examples below explore PromQL in Prometheus YAML rules and simple Go, Python, JSON, and Rust <code>expr</code> values.</p>
    </article>
  </div>
  ${cards}
  <div class="legend">
    <span style="color:#7ee787">YAML key / JSON property</span>
    <span style="color:#ff7b72">aggregation / modifier / operator</span>
    <span style="color:#d2a8ff">function</span>
    <span style="color:#ffa657">metric or identifier</span>
    <span style="color:#79c0ff">duration / number</span>
  </div>
  <p>This preview uses minimal host grammars and a GitHub-like dark palette, not GitHub.com's production renderer. The code-language triggers are intentionally simple feasibility demos, not complete parsers.</p>
</body>
</html>`;
}
