import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

const page = readFileSync("public/index.html", "utf8").replace(/\r\n?/g, "\n");
const scripts = [...page.matchAll(/<script>([\s\S]*?)<\/script>/g)];
if (scripts.length !== 1) {
  throw new Error("Expected one inline piano script in public/index.html.");
}

const hash = createHash("sha256").update(scripts[0][1]).digest("base64");
writeFileSync("public/_headers", `/*\n  Content-Security-Policy: script-src 'sha256-${hash}'\n`);
