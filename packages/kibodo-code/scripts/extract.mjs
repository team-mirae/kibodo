// Regenerates lib/data/bada.json from scripts/ranges.json.
// Usage: node scripts/extract.mjs <path-to-bada-checkout>
// Reads the commit pinned in scripts/source.json; the checkout only has to contain it.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  excerptText,
  isExcluded,
  languageOf,
  readLines,
  readPinned,
  SOURCE,
} from "./lib.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const dir = process.argv[2];
if (!dir) throw new Error("usage: extract.mjs <bada-dir>");
const { repo, commit } = SOURCE;
const ranges = JSON.parse(readFileSync(join(here, "ranges.json"), "utf8"));
const excerpts = ranges
  .filter(({ path, startLine }) => !isExcluded(path, startLine))
  .map(({ path, startLine, endLine }) => {
    const text = excerptText(readLines(dir, path), startLine, endLine);
    if (text == null)
      throw new Error(`unusable range ${path}:${startLine}-${endLine}`);
    return { path, startLine, endLine, language: languageOf(path), text };
  });
const data = {
  source: repo,
  commit,
  license: "MIT",
  excerpts,
};
writeFileSync(
  join(here, "../lib/data/bada.json"),
  JSON.stringify(data, null, 2) + "\n",
);
writeFileSync(
  join(here, "../lib/data/LICENSE-bada.txt"),
  readPinned(dir, "LICENSE"),
);
console.log(`${excerpts.length} excerpts @ ${commit}`);
