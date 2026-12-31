import { mkdir, writeFile } from "node:fs/promises";
import { createPreviewPage } from "../src/preview-page.js";

await mkdir("site", { recursive: true });
await writeFile("site/index.html", createPreviewPage());
console.log("Built GitHub Pages site in site/");
