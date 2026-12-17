// Documents and checks how lib/data/handle-words.json was produced.
//
// The random handles are an adjective and a noun, e.g. "quiet-harbor". The
// words come from SCOWL (https://github.com/en-wl/wordlist, tag
// rel-2026.02.25), built into its sqlite database (`make scowl.db` in a
// checkout of that tag).
//
//   node scripts/handle-words.mjs candidates <scowl.db>
//     Prints every candidate as "<kind> <word>", one per line.
//   node scripts/handle-words.mjs check <scowl.db>
//     Checks that every word in lib/data/handle-words.json is a candidate of
//     its kind, sorted, unique and not on the deny list.
//
// Candidates are lemmas tagged adjective (aj0, a0 = adjective/adverb) or noun
// (n0, m0 = noun/verb), in the most common size class (size <= 35), with
// American or region-neutral spelling and no variant level above "common",
// without any usage note (informal, vulgar, offensive...), 3-8 letters a-z.
//
// The committed lists were then picked by hand from the candidates: common,
// friendly and neutral words only, so no negative, violent, body, medical,
// religious, political or offensive words, and no slang double meanings.
//
// The task first asked to intersect the candidates with
// keybr-content-words' words-en-modern.json. That list leaves out many plain
// words (calm, bright, gentle, garden, harbor, maple, otter...), so SCOWL's
// size class is used as the measure of "common" instead.

import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

const [command, dbPath] = process.argv.slice(2);
if ((command !== "candidates" && command !== "check") || dbPath == null) {
  console.error("usage: handle-words.mjs candidates|check <scowl.db>");
  process.exit(2);
}

const POS = { adjectives: ["aj0", "a0"], nouns: ["n0", "m0"] };

const db = new DatabaseSync(dbPath, { readOnly: true });
const candidates = {};
for (const [kind, poses] of Object.entries(POS)) {
  const rows = db
    .prepare(
      `SELECT DISTINCT word FROM scowl_
       WHERE pos IN (${poses.map(() => "?").join(", ")})
         AND size <= 35
         AND category = ''
         AND region IN ('', 'US')
         AND spelling IN ('_', 'A')
         AND variant_level <= 1
         AND usage_note = ''
       ORDER BY word`,
    )
    .all(...poses);
  candidates[kind] = new Set(
    rows.map(({ word }) => word).filter((word) => /^[a-z]{3,8}$/.test(word)),
  );
}
db.close();

if (command === "candidates") {
  for (const [kind, words] of Object.entries(candidates)) {
    for (const word of words) {
      console.log(`${kind} ${word}`);
    }
  }
  process.exit(0);
}

const lists = JSON.parse(
  readFileSync(new URL("../lib/data/handle-words.json", import.meta.url)),
);
// The same scrambled deny list as lib/handle.ts.
const deny = new Set(
  JSON.parse(
    readFileSync(new URL("../lib/data/handle-deny.json", import.meta.url)),
  ).map((word) => {
    const n = word.length;
    let s = "";
    for (let i = 0; i < n; i++) {
      s += word[(23 * i + 13) % n];
    }
    return s;
  }),
);
let errors = 0;
for (const [kind, words] of Object.entries(lists)) {
  const known = candidates[kind];
  if (known == null) {
    console.error(`unknown kind: ${kind}`);
    errors++;
    continue;
  }
  words.forEach((word, i) => {
    if (!known.has(word)) {
      console.error(`${kind}: not a candidate: ${word}`);
      errors++;
    }
    if (deny.has(word)) {
      console.error(`${kind}: denied: ${word}`);
      errors++;
    }
    if (i > 0 && words[i - 1] >= word) {
      console.error(`${kind}: not sorted or duplicate: ${word}`);
      errors++;
    }
  });
  console.log(`${kind}: ${words.length} words of ${known.size} candidates`);
}
process.exit(errors > 0 ? 1 : 0);
