// Inline the production bundle so a presenter can open the demo from disk.
import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const dist = resolve("dist");
const asset = (name) => readFile(resolve(dist, name.replace(/^\//, "")));
let html = await readFile(resolve(dist, "index.html"), "utf8");
const script = html.match(/<script\b[^>]*\bsrc="([^"]+)"[^>]*><\/script>/);
const stylesheet = html.match(
  /<link\b[^>]*rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/,
);
if (!script || !stylesheet)
  throw new Error("Missing Vite script or stylesheet in dist/index.html");
const js = (await asset(script[1]))
  .toString()
  .replace(/<\/script/gi, "<\\/script");
let css = (await asset(stylesheet[1])).toString();
for (const [url, filename] of css.matchAll(
  /url\(["']?([^)"']+\.woff2)["']?\)/g,
)) {
  const fontPath = new URL(
    filename,
    new URL(stylesheet[1], "https://offline.invalid/"),
  ).pathname;
  const font = await asset(fontPath);
  css = css.replace(
    url,
    () => "url(data:font/woff2;base64," + font.toString("base64") + ")",
  );
}
const icon = (await asset("favicon.svg")).toString("base64");
html = html
  .replace("./favicon.svg", "data:image/svg+xml;base64," + icon)
  .replace(script[0], () => '<script type="module">' + js + "</script>")
  .replace(stylesheet[0], () => "<style>" + css + "</style>");
// Package the local compiler too, including the worker and compressed sysroot.
const embedded = {};
for (const name of [
  "worker.js",
  "runtime-manifest.v1.json",
  "bin/memfs.wasm.gz",
  "bin/clang.wasm.gz",
  "bin/lld.wasm.gz",
  "bin/sysroot.tar.gz",
  "NOTICES.txt",
]) {
  embedded[name] = (await asset("compiler/" + name)).toString("base64");
}
html = html.replace(
  "</body>",
  () =>
    '<script type="application/json" id="compiler-assets">' +
    JSON.stringify(embedded) +
    "</script></body>",
);
await writeFile(resolve(dist, "AlgoQuest.html"), html);
console.log("Offline demo ready: dist/AlgoQuest.html");
