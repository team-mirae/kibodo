// Picks evenly spread, non-overlapping candidates per file and writes scripts/ranges.json.
// Usage: node select-ranges.mjs <bada-dir>
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { excerptText, isExcluded, readLines } from "./lib.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const dir = process.argv[2];
const quotas = {
  "engine/src/session.rs": 9,
  "engine/src/field.rs": 7,
  "engine/src/layout.rs": 5,
  "engine/src/read.rs": 4,
  "engine/src/keymodel.rs": 3,
  "engine/src/search.rs": 3,
  "engine/src/kanji.rs": 4,
  "engine/src/learn.rs": 2,
  "crates/compat/src/event.rs": 4,
  "crates/compat/src/reply.rs": 3,
  "crates/compat/src/key.rs": 2,
  "crates/compat/src/ffi.rs": 4,
  "cli/src/server.rs": 4,
  "cli/src/commands.rs": 3,
  "cli/src/keys.rs": 3,
  "harness/web/src/keytable.js": 6,
  "harness/web/src/harness.js": 6,
  "harness/web/src/engine.js": 6,
  "harness/web/src/field.js": 2,
  "settings/src/model.js": 2,
  "harness/web/src/app.js": 2,
  "harness/mac/Sources/Core/KeyTable.swift": 7,
  "harness/mac/Sources/App/KeyRouter.swift": 7,
  "harness/mac/Sources/Core/Engine.swift": 4,
  "harness/windows/src/core/keytable.cpp": 6,
  "harness/windows/src/core/engine.cpp": 4,
  "harness/windows/src/core/settings.cpp": 4,
  "harness/linux/src/core/engine.cpp": 2,
  "harness/linux/src/core/settings.cpp": 2,
};
const finder = join(here, "find-candidates.mjs");
const seen = new Set();
const ranges = [];
for (const [path, quota] of Object.entries(quotas)) {
  const out = execFileSync("node", [finder, dir, path], { encoding: "utf8" });
  const { candidates } = JSON.parse(out);
  const lines = readLines(dir, path);
  const picked = [];
  const n = candidates.length;
  for (let k = 0; k < n && picked.length < quota; k++) {
    // sweep an evenly spaced grid, then fall back to the remainder
    const idx = k < quota ? Math.floor(((k + 0.5) * n) / quota) : k - quota;
    const [s, e] = candidates[Math.min(idx, n - 1)];
    if (picked.some(([ps, pe]) => s <= pe && ps <= e)) continue;
    if (isExcluded(path, s)) continue;
    const text = excerptText(lines, s, e);
    if (seen.has(text)) continue;
    seen.add(text);
    picked.push([s, e]);
  }
  for (let k = 0; picked.length < quota && k < n; k++) {
    const [s, e] = candidates[k];
    if (picked.some(([ps, pe]) => s <= pe && ps <= e)) continue;
    if (isExcluded(path, s)) continue;
    const text = excerptText(lines, s, e);
    if (seen.has(text)) continue;
    seen.add(text);
    picked.push([s, e]);
  }
  picked.sort((a, b) => a[0] - b[0]);
  for (const [s, e] of picked) ranges.push({ path, startLine: s, endLine: e });
}
writeFileSync(
  join(here, "ranges.json"),
  JSON.stringify(ranges, null, 1) + "\n",
);
console.log(ranges.length);
