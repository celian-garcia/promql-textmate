import { createServer } from "node:http";
import { tokenizeYaml } from "../src/tokenize-yaml.js";

const sample = [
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
].join("\n");

function escapeHtml(text) {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

function colorForScope(scopes) {
  const scope = [...scopes].reverse().find((item) => item.includes(".promql") || item.includes(".yaml")) ?? "";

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

function render(source) {
  return tokenizeYaml(source).map((tokens) =>
    tokens.map(({ text, scopes }) => {
      const scope = [...scopes].reverse().find((item) =>
        item.includes(".promql") || item.includes(".yaml")
      ) ?? "";
      return `<span style="color:${colorForScope(scopes)}" title="${escapeHtml(scope)}">${escapeHtml(text)}</span>`;
    }).join("")
  ).join("\n");
}

const page = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>PromQL TextMate preview</title>
  <style>
    :root { color-scheme: dark; font: 14px/1.6 ui-monospace, SFMono-Regular, Menlo, monospace; background: #0d1117; color: #e6edf3; }
    body { max-width: 1000px; margin: 40px auto; padding: 0 24px; }
    h1 { font: 600 22px/1.3 system-ui, sans-serif; }
    p { color: #8b949e; font: 14px/1.5 system-ui, sans-serif; }
    pre { overflow: auto; padding: 22px; border: 1px solid #30363d; border-radius: 8px; background: #161b22; }
    span { white-space: pre; }
    .legend { display: flex; flex-wrap: wrap; gap: 12px 24px; margin-top: 20px; font: 13px system-ui, sans-serif; }
    .legend span { white-space: normal; }
    .note { margin-top: 24px; padding: 12px 16px; border-left: 3px solid #d29922; background: #161b22; }
  </style>
</head>
<body>
  <h1>PromQL in Prometheus YAML rules</h1>
  <p>TextMate tokenization preview for inline and block-scalar <code>expr:</code> values. Hover a token to see its scope.</p>
  <pre><code>${render(sample)}</code></pre>
  <div class="legend">
    <span style="color:#7ee787">YAML key</span>
    <span style="color:#ff7b72">aggregation / modifier / operator</span>
    <span style="color:#d2a8ff">function</span>
    <span style="color:#ffa657">metric or identifier</span>
    <span style="color:#79c0ff">duration / number</span>
  </div>
  <p class="note">This is a local TextMate preview using a minimal YAML host grammar and a GitHub-like dark palette; it is not GitHub.com's production renderer.</p>
</body>
</html>`;

const port = Number(process.env.PORT ?? 4173);
const server = createServer((request, response) => {
  if (request.url !== "/") {
    response.writeHead(404);
    response.end("Not found");
    return;
  }
  response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
  response.end(page);
});

server.listen(port, "127.0.0.1", () => {
  console.log(`PromQL TextMate preview: http://127.0.0.1:${port}`);
});
