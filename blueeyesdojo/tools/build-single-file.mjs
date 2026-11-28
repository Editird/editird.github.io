// Builds 青眼決鬥研習所.html: index.html with styles, scripts and images inlined.
// Usage: node tools/build-single-file.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (name) => readFileSync(join(root, name), "utf8");
const dataUri = (name) => `data:image/webp;base64,${readFileSync(join(root, name)).toString("base64")}`;

const css = read("styles.css").replace(/url\("([\w.-]+\.webp)"\)/g, (_, file) => `url("${dataUri(file)}")`);
let html = read("index.html")
  .replace('  <link rel="stylesheet" href="styles.css">', () => `  <style>\n${css}\n  </style>`)
  .replace(/  <script src="([\w.-]+\.js)"><\/script>/g, (_, file) => `  <script>\n${read(file)}\n  </script>`);
if (/<script src=|<link rel="stylesheet"/.test(html)) throw new Error("An asset was not inlined.");
writeFileSync(join(root, "青眼決鬥研習所.html"), html);
console.log(`Wrote 青眼決鬥研習所.html (${(Buffer.byteLength(html) / 1024).toFixed(0)} KB)`);
