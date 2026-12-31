import { tokenize } from "./tokenize.js";

const longPromql = [
  "histogram_quantile(",
  "  0.99,",
  "  sum by (le, cluster, service) (",
  "    rate(http_request_duration_seconds_bucket[5m])",
  "  )",
  ")"
].join("\n");

const examples = [
  {
    title: "Prometheus rules",
    context: "Inline alert + multiline recording rule",
    scope: "source.yaml",
    source: [
      "groups:",
      "  - name: example",
      "    rules:",
      "      - alert: HighRequestRate",
      "        expr: sum by (job) (rate(http_requests_total[5m])) > 5",
      "      - record: job:http_requests:rate5m",
      "        expr: |",
      ...longPromql.split("\n").map((line) => `          ${line}`),
      "        labels:",
      "          severity: warning"
    ].join("\n")
  },
  {
    title: "JSON",
    context: "Inline expression in a rule configuration",
    scope: "source.json",
    source: [
      "{",
      '  "groups": [{',
      '    "name": "example",',
      '    "rules": [{',
      '      "record": "job:http_requests:rate5m",',
      '      "expr": "sum by (job) (rate(http_requests_total[5m]))"',
      "    }]",
      "  }]",
      "}"
    ].join("\n")
  },
  {
    title: "Go",
    context: "Function, comment, and raw multiline string",
    scope: "source.go",
    source: [
      "package main",
      "",
      "import \"fmt\"",
      "",
      "func buildQuery() string {",
      "  // A longer PromQL expression in a Go raw string.",
      "  expr := `",
      ...longPromql.split("\n").map((line) => `    ${line}`),
      "  `",
      "  return expr",
      "}",
      "",
      "func main() {",
      "  fmt.Println(buildQuery())",
      "}"
    ].join("\n")
  },
  {
    title: "Python",
    context: "Function and triple-quoted multiline string",
    scope: "source.python",
    source: [
      "def build_query():",
      "    # Query consumed by a recording-rule generator.",
      "    expr = \"\"\"",
      ...longPromql.split("\n").map((line) => `        ${line}`),
      "    \"\"\"",
      "    return expr"
    ].join("\n")
  },
  {
    title: "Rust",
    context: "Function and raw multiline string",
    scope: "source.rust",
    source: [
      "fn build_query() -> &'static str {",
      "    // Query used by the rule builder.",
      "    let expr = r#\"",
      ...longPromql.split("\n").map((line) => `    ${line}`),
      "    \"#;",
      "    expr",
      "}"
    ].join("\n")
  }
];

function escapeHtml(text) {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

function colorForScope(scopes) {
  const scope = scopes.at(-1) ?? "";

  if (scope.includes("comment")) return "#8995a8";
  if (scope.includes("keyword.operator.aggregate") || scope.includes("keyword.control")) return "#ff7b8b";
  if (scope.includes("support.function")) return "#d6a5ff";
  if (scope.includes("constant.numeric") || scope.includes("constant.language")) return "#83c7ff";
  if (scope.includes("string")) return "#a5e1d3";
  if (scope.includes("variable.other")) return "#ffc078";
  if (scope.includes("entity.name.tag")) return "#9be7a5";
  if (scope.includes("keyword.operator")) return "#ff7b8b";
  return "#e9edf5";
}

function render(source, scopeName) {
  return tokenize(source, scopeName).map((tokens) =>
    tokens.map(({ text, scopes }) => {
      const scope = scopes.at(-1) ?? "";
      return `<span style="color:${colorForScope(scopes)}" title="${escapeHtml(scope)}">${escapeHtml(text)}</span>`;
    }).join("")
  ).join("\n");
}

function renderCall(source, scopeName) {
  const sourceLines = source.split("\n")
    .map((line) => `  ${JSON.stringify(line)}`)
    .join(",\n");
  return [
    "// Load TextMate tokens, escape their text, and turn scopes into HTML.",
    'import { tokenize } from "./tokenize.js";',
    "",
    "const source = [",
    sourceLines,
    '].join("\\n");',
    `const scopeName = ${JSON.stringify(scopeName)};`,
    "",
    "function escapeHtml(text) {",
    '  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");',
    "}",
    "",
    "function colorForScope(scopes) {",
    '  const scope = scopes.at(-1) ?? "";',
    '  if (scope.includes("comment")) return "#8995a8";',
    '  if (scope.includes("keyword.operator.aggregate") || scope.includes("keyword.control")) return "#ff7b8b";',
    '  if (scope.includes("support.function")) return "#d6a5ff";',
    '  if (scope.includes("constant.numeric") || scope.includes("constant.language")) return "#83c7ff";',
    '  if (scope.includes("string")) return "#a5e1d3";',
    '  if (scope.includes("variable.other")) return "#ffc078";',
    '  if (scope.includes("entity.name.tag")) return "#9be7a5";',
    '  if (scope.includes("keyword.operator")) return "#ff7b8b";',
    '  return "#e9edf5";',
    "}",
    "",
    "function render(source, scopeName) {",
    "  const lines = tokenize(source, scopeName);",
    "  return lines.map(function (tokens) {",
    "    return tokens.map(function (token) {",
    '      const scope = escapeHtml(token.scopes.at(-1) ?? "");',
    "      const color = colorForScope(token.scopes);",
    '      return "<span style=\\"color:" + color + "\\" title=\\"" + scope + "\\">" + escapeHtml(token.text) + "</span>";',
    '    }).join("");',
    '  }).join("\\n");',
    "}",
    "",
    'document.querySelector("#output").innerHTML = render(source, scopeName);'
  ].join("\n");
}

export function createPreviewPage() {
  const cards = examples.map(({ title, context, source, scope }) => `
    <article class="example-card" data-example-card>
      <div class="example-heading">
        <div>
          <h3>${title}</h3>
          <p>${context}</p>
        </div>
        <div class="card-tools">
          <code class="scope-label">${scope}</code>
          <div class="card-toggle" role="group" aria-label="Show ${title} as text or JavaScript">
            <button type="button" data-card-view="text" aria-pressed="true">Text</button>
            <button type="button" data-card-view="code" aria-pressed="false">Code</button>
          </div>
        </div>
      </div>
      <div data-card-panel="text">
        <pre><code>${render(source, scope)}</code></pre>
      </div>
      <div data-card-panel="code" hidden>
        <p class="code-caption">Source sample → TextMate tokens → colored HTML</p>
        <pre><code>${render(renderCall(source, scope), "source.js")}</code></pre>
      </div>
    </article>`).join("");

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#080b12">
  <meta name="description" content="An experimental TextMate preview exploring PromQL highlighting in YAML rules and code strings.">
  <title>PromQL TextMate Lab</title>
  <style>
    :root {
      color-scheme: dark;
      font: 16px/1.6 Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      background: #080b12;
      color: #e9edf5;
      font-synthesis: none;
      text-rendering: optimizeLegibility;
      --muted: #9aa6ba;
      --line: rgba(159, 177, 205, .14);
      --panel: rgba(17, 24, 39, .78);
      --mint: #8de6ca;
      --violet: #b7a3ff;
    }
    * { box-sizing: border-box; }
    body {
      min-width: 320px;
      margin: 0;
      background:
        radial-gradient(ellipse at 18% 0%, rgba(86, 102, 210, .20), transparent 34rem),
        radial-gradient(ellipse at 88% 17%, rgba(69, 188, 155, .11), transparent 29rem),
        #080b12;
    }
    a { color: #a9c8ff; text-decoration-color: rgba(169, 200, 255, .42); text-underline-offset: 3px; }
    a:hover { color: #d3e2ff; text-decoration-color: currentColor; }
    .shell { width: min(1120px, calc(100% - 48px)); margin: 0 auto; }
    .topbar { display: flex; align-items: center; justify-content: space-between; padding: 14px 0; border-bottom: 1px solid var(--line); }
    .brand { display: inline-flex; gap: 10px; align-items: center; color: #f2f4f9; font-size: 13px; font-weight: 750; letter-spacing: .12em; text-decoration: none; }
    .brand-mark { display: grid; width: 30px; height: 30px; place-items: center; border: 1px solid rgba(141, 230, 202, .32); border-radius: 9px; background: rgba(141, 230, 202, .08); color: var(--mint); font: 700 12px/1 ui-monospace, monospace; letter-spacing: -.08em; }
    .top-label, .eyebrow, .scope-label { font: 11px/1.4 ui-monospace, SFMono-Regular, Menlo, monospace; letter-spacing: .08em; text-transform: uppercase; }
    .top-label { padding: 7px 10px; border: 1px solid rgba(183, 163, 255, .25); border-radius: 999px; background: rgba(183, 163, 255, .07); color: #c8baff; }
    main { padding: 0 0 72px; }
    .hero { max-width: 900px; padding: 16px 0 12px; }
    .eyebrow { display: inline-flex; align-items: center; gap: 9px; color: var(--mint); }
    .eyebrow-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--mint); box-shadow: 0 0 16px rgba(141, 230, 202, .75); }
    h1 { margin: 8px 0 6px; font-size: clamp(34px, 4.7vw, 52px); font-weight: 690; letter-spacing: -.065em; line-height: 1.05; }
    h1 span { color: transparent; background: linear-gradient(105deg, #a9c8ff 5%, #c3a9ff 48%, #8de6ca 100%); background-clip: text; -webkit-background-clip: text; }
    .hero-copy { max-width: 700px; margin: 0; color: #b1bbcc; font-size: 15px; line-height: 1.5; }
    .experiment-note { display: flex; gap: 11px; align-items: center; margin: 0 0 18px; padding: 8px 12px; border: 1px solid rgba(243, 190, 113, .25); border-radius: 11px; background: linear-gradient(110deg, rgba(243, 190, 113, .085), rgba(17, 24, 39, .62) 55%); }
    .note-icon { display: grid; flex: 0 0 20px; height: 20px; place-items: center; border: 1px solid rgba(243, 190, 113, .42); border-radius: 50%; color: #f3c780; font: 700 11px/1 ui-monospace, monospace; }
    .experiment-note strong { display: inline; margin: 0 7px 0 0; color: #f4d5a5; font-size: 12px; }
    .experiment-note p { display: inline; margin: 0; color: #b9b3a9; font-size: 12px; line-height: 1.45; }
    .section { margin-top: 46px; }
    .examples-section { margin-top: 8px; }
    .section-kicker { margin: 0 0 7px; color: var(--mint); font: 11px/1.4 ui-monospace, SFMono-Regular, Menlo, monospace; letter-spacing: .12em; text-transform: uppercase; }
    .section-title { margin: 0; font-size: clamp(25px, 3.5vw, 36px); font-weight: 620; letter-spacing: -.04em; line-height: 1.15; }
    .section-intro { max-width: 675px; margin: 12px 0 0; color: var(--muted); font-size: 14px; }
    .context-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; margin-top: 25px; }
    .context-card { min-height: 200px; padding: 21px; border: 1px solid var(--line); border-radius: 14px; background: linear-gradient(145deg, rgba(20, 29, 46, .82), rgba(13, 18, 30, .76)); box-shadow: 0 18px 45px rgba(0, 0, 0, .13); }
    .card-index { display: block; margin-bottom: 22px; color: #8d98ac; font: 11px/1.4 ui-monospace, SFMono-Regular, Menlo, monospace; }
    .context-card h3 { margin: 0 0 8px; font-size: 15px; font-weight: 620; }
    .context-card p { margin: 0; color: var(--muted); font-size: 13px; line-height: 1.65; }
    .examples-heading { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: end; gap: 18px; }
    .examples-count { color: #9eaac0; font: 12px/1.5 ui-monospace, SFMono-Regular, Menlo, monospace; }
    .card-tools { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 7px; }
    .card-toggle { display: inline-flex; gap: 2px; padding: 2px; border: 1px solid var(--line); border-radius: 7px; background: rgba(5, 8, 14, .55); }
    .card-toggle button { padding: 5px 8px; border: 0; border-radius: 5px; background: transparent; color: #9eaac0; font: 10px/1.2 ui-monospace, SFMono-Regular, Menlo, monospace; cursor: pointer; }
    .card-toggle button[aria-pressed="true"] { background: rgba(141, 230, 202, .13); color: var(--mint); }
    .card-toggle button:focus-visible { outline: 2px solid var(--mint); outline-offset: 2px; }
    .example-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 15px; margin-top: 25px; }
    .example-card { min-width: 0; overflow: hidden; border: 1px solid var(--line); border-radius: 13px; background: var(--panel); box-shadow: 0 15px 40px rgba(0, 0, 0, .18); }
    .example-card:first-child { border-color: rgba(141, 230, 202, .28); }
    .example-card:first-child .example-heading { background: rgba(141, 230, 202, .035); }
    .example-heading { display: flex; min-height: 66px; align-items: center; justify-content: space-between; gap: 16px; padding: 13px 17px; border-bottom: 1px solid var(--line); }
    .example-heading h3 { margin: 0; font-size: 14px; font-weight: 630; }
    .example-heading p { margin: 2px 0 0; color: #8995a8; font-size: 11px; }
    .scope-label { flex: 0 0 auto; padding: 5px 7px; border: 1px solid rgba(183, 163, 255, .18); border-radius: 6px; color: #b9abed; font-size: 9px; letter-spacing: .035em; text-transform: none; }
    pre { overflow: auto; margin: 0; padding: 17px; background: rgba(5, 8, 14, .48); color: #e9edf5; font: 12px/1.85 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; tab-size: 2; }
    pre code { font: inherit; }
    pre span { white-space: pre; }
    .legend { display: flex; flex-wrap: wrap; gap: 10px 19px; margin-top: 21px; color: #aab4c5; font-size: 11px; }
    .legend-item { display: inline-flex; align-items: center; gap: 7px; }
    .swatch { width: 7px; height: 7px; border-radius: 50%; }
    .fine-print { margin: 24px 0 0; color: #7f8a9e; font-size: 12px; line-height: 1.65; }
    .code-caption { margin: 0; padding: 9px 14px 0; color: var(--muted); font-size: 11px; }
    [data-card-panel][hidden] { display: none; }
    footer { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 10px; padding: 22px 0 30px; border-top: 1px solid var(--line); color: #7f8a9e; font-size: 11px; }
    footer a { color: #a8b7ce; }
    @media (max-width: 760px) {
      .context-grid { grid-template-columns: 1fr; }
      .context-card { min-height: auto; }
      .card-index { margin-bottom: 12px; }
    }
    @media (max-width: 560px) {
      .shell { width: min(100% - 32px, 1120px); }
      .topbar { padding: 12px 0; }
      .brand { font-size: 11px; }
      .top-label { padding: 6px 8px; font-size: 9px; }
      .hero { padding: 14px 0 10px; }
      .experiment-note { align-items: flex-start; margin-bottom: 16px; }
      .experiment-note strong { display: block; margin-bottom: 2px; }
      .section { margin-top: 38px; }
      .example-grid { grid-template-columns: 1fr; }
      pre { padding: 14px; font-size: 11px; }
      .scope-label { font-size: 8px; }
    }
  </style>
</head>
<body>
  <div class="shell">
    <header class="topbar">
      <a class="brand" href="https://github.com/celian-garcia/promql-textmate"><span class="brand-mark" aria-hidden="true">&lt;/&gt;</span><span>PROMQL TEXTMATE LAB</span></a>
      <span class="top-label">Experimental preview</span>
    </header>
    <main>
      <section class="hero">
        <span class="eyebrow"><span class="eyebrow-dot"></span> A syntax-highlighting feasibility study</span>
        <h1>PromQL, <span>in context.</span></h1>
        <p class="hero-copy">A quick look at PromQL highlighting in the files where people write it.</p>
      </section>

      <aside class="experiment-note">
        <span class="note-icon" aria-hidden="true">!</span>
        <div>
          <strong>Experiment only — feedback wanted</strong>
          <p>This preview is for judging whether the look and feel is acceptable and whether highlighting PromQL in these contexts would be useful. It is not production-ready or official GitHub support.</p>
        </div>
      </aside>

      <section class="section examples-section" aria-labelledby="examples-title">
        <div class="examples-heading">
          <div>
            <p class="section-kicker">Look & feel</p>
            <h2 class="section-title" id="examples-title">PromQL, in the files around it.</h2>
            <p class="section-intro">YAML shows both inline and multiline rules; JSON sits beside it, with fuller code context below.</p>
          </div>
          <span class="examples-count">01 — 05 / DEMOS</span>
        </div>
        <div class="example-grid">${cards}
        </div>
        <div class="legend" aria-label="Syntax color legend">
          <span class="legend-item"><span class="swatch" style="background:#9be7a5"></span>Host key</span>
          <span class="legend-item"><span class="swatch" style="background:#ff7b8b"></span>Operator / modifier</span>
          <span class="legend-item"><span class="swatch" style="background:#d6a5ff"></span>PromQL function</span>
          <span class="legend-item"><span class="swatch" style="background:#ffc078"></span>Metric / identifier</span>
          <span class="legend-item"><span class="swatch" style="background:#83c7ff"></span>Duration / number</span>
        </div>
        <p class="fine-print">Each Code tab shows the JavaScript call for that specific sample. The renderer and tokenizer live in <a href="https://github.com/celian-garcia/promql-textmate/blob/main/preview/src/preview-page.js">the preview</a> and <a href="https://github.com/celian-garcia/promql-textmate/blob/main/preview/src/tokenize.js">its tokenizer</a>; the reusable PromQL grammar is separate in <a href="https://github.com/celian-garcia/promql-textmate/tree/main/lib/syntaxes">lib/syntaxes</a>. This preview uses upstream TextMate host grammars; its injection triggers remain heuristic, not production parsing. See the <a href="https://github.com/celian-garcia/promql-textmate/blob/main/lib/README.md">grammar library guide</a> to create and load a grammar.</p>
      </section>

      <section class="section" aria-labelledby="reach-title">
        <p class="section-kicker">Why TextMate?</p>
        <h2 class="section-title" id="reach-title">A grammar format with reach.</h2>
        <p class="section-intro">TextMate assigns scopes to tokens; editors and code-hosting tools consume those scopes for highlighting and related editor features. It is a reusable format—not a single editor, and not automatic support everywhere.</p>
        <div class="context-grid">
          <article class="context-card">
            <span class="card-index">01 / EDITORS</span>
            <h3>VS Code & IntelliJ IDEA</h3>
            <p><a href="https://code.visualstudio.com/api/language-extensions/syntax-highlight-guide" target="_blank" rel="noreferrer">VS Code</a> uses TextMate for syntax tokenization; <a href="https://www.jetbrains.com/help/idea/textmate.html" target="_blank" rel="noreferrer">IntelliJ IDEA</a> also supports imported TextMate bundles. This grammar still needs packaging and validation there, especially for injections.</p>
            <p>The separate <a href="https://github.com/celian-garcia/promql-intellij" target="_blank" rel="noreferrer">PromQL IntelliJ plugin</a> already highlights PromQL, but uses its own Kotlin lexer and IntelliJ injection, not this TextMate grammar.</p>
          </article>
          <article class="context-card">
            <span class="card-index">02 / GITHUB</span>
            <h3>GitHub code views</h3>
            <p><a href="https://docs.github.com/en/get-started/writing-on-github/working-with-advanced-formatting/creating-and-highlighting-code-blocks" target="_blank" rel="noreferrer">GitHub uses Linguist</a> to detect languages and select third-party grammars for syntax highlighting. <a href="https://github.com/github-linguist/linguist/blob/main/vendor/README.md" target="_blank" rel="noreferrer">Linguist's grammar catalog</a> is the relevant path to propose support; this prototype is not yet supported by GitHub.</p>
          </article>
          <article class="context-card">
            <span class="card-index">03 / INJECTIONS</span>
            <h3>Embedded expressions</h3>
            <p>Injection grammars can scope one language inside another. Here, the experiment places PromQL inside YAML rule expressions and simple <code>expr</code> values in Go, Python, JSON, and Rust.</p>
          </article>
        </div>
      </section>
    </main>
    <footer>
      <span>PromQL TextMate Lab · a community experiment</span>
      <a href="https://github.com/celian-garcia/promql-textmate">View source on GitHub ↗</a>
    </footer>
  </div>
  <script>
    document.querySelectorAll("[data-example-card]").forEach((card) => {
      const buttons = card.querySelectorAll("[data-card-view]");
      const panels = card.querySelectorAll("[data-card-panel]");
      buttons.forEach((button) => {
        button.addEventListener("click", () => {
          buttons.forEach((item) => {
            item.setAttribute("aria-pressed", String(item === button));
          });
          panels.forEach((panel) => {
            panel.hidden = panel.dataset.cardPanel !== button.dataset.cardView;
          });
        });
      });
    });
  </script>
</body>
</html>`;
}
