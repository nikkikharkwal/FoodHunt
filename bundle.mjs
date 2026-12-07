import fs from "node:fs";
import { build } from "esbuild";
const assets = {};
for (const p of fs.readdirSync("web", { recursive: true })) {
  if (!fs.statSync("web/" + p).isFile()) continue;
  assets[p === "index.html" ? "/" : "/" + p] = [
    {
      html: "text/html; charset=utf-8",
      js: "text/javascript",
      css: "text/css",
      webp: "image/webp",
    }[p.split(".").pop()],
    fs.readFileSync("web/" + p).toString("base64"),
  ];
}
fs.writeFileSync("web-assets.json", JSON.stringify(assets));
await build({
  entryPoints: ["worker.mjs"],
  bundle: true,
  format: "esm",
  outfile: "dist/server/index.js",
});
fs.rmSync("web-assets.json");
if (fs.existsSync(".openai/hosting.json"))
  fs.cpSync(".openai", "dist/.openai", { recursive: true });
