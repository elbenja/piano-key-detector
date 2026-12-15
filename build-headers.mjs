import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

const pages = ["public/index.html", "public/piano-monitor.html"];
const hashes = pages.map(path => {
  const page = readFileSync(path, "utf8").replace(/\r\n?/g, "\n");
  const scripts = [...page.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  if (scripts.length !== 1) {
    throw new Error(`Expected one inline piano script in ${path}.`);
  }
  return `'sha256-${createHash("sha256").update(scripts[0][1]).digest("base64")}'`;
});

writeFileSync("public/_headers", `/*\n  Content-Security-Policy: script-src ${hashes.join(" ")}\n`);
