// Checks every excerpt is verbatim against a checkout. Usage: node scripts/verify.mjs <bada-dir>
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { isExcluded, readPinned, SOURCE } from "./lib.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const dir = process.argv[2];
const data = JSON.parse(
  readFileSync(join(here, "../lib/data/bada.json"), "utf8"),
);
let bad = 0;
if (data.commit !== SOURCE.commit) {
  bad++;
  console.log("COMMIT", data.commit, "is not the pinned", SOURCE.commit);
}
for (const e of data.excerpts) {
  if (isExcluded(e.path, e.startLine)) {
    bad++;
    console.log("EXCLUDED", e.path, e.startLine);
  }
  const src = readPinned(dir, e.path)
    .split("\n")
    .slice(e.startLine - 1, e.endLine);
  const kept = src
    .map((l) => l.replace(/\s+$/, ""))
    .filter((l) => l.trim() && !/^\s*(\/\/|\/\*|\*\/|\*(\s|$))/.test(l));
  const ex = e.text.split("\n");
  const indent = Math.min(...kept.map((l) => l.match(/^ */)[0].length));
  const ok =
    kept.length === ex.length &&
    kept.every((l, i) => l.slice(indent) === ex[i]);
  if (!ok) {
    bad++;
    console.log("MISMATCH", e.path, e.startLine);
  }
  if (/[^\x20-\x7e\n]/.test(e.text)) {
    bad++;
    console.log("NONASCII", e.path, e.startLine);
  }
}
console.log(bad ? `${bad} problems` : `all ${data.excerpts.length} verbatim`);
