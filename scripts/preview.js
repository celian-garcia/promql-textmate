import { createServer } from "node:http";
import { createPreviewPage } from "../src/preview-page.js";

const page = createPreviewPage();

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
