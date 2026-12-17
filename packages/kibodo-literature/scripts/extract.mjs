// Usage: node scripts/extract.mjs <wealth-of-nations.html>
//
// Regenerates lib/data/wealth-of-nations.json from the HTML of the modernized
// Wealth of Nations. Every paragraph and list item becomes one or more typing
// excerpts: typographic punctuation is folded to what a JIS keyboard types,
// paragraphs that still contain other characters are dropped, and long
// paragraphs are split at sentence boundaries.

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const MIN = 80;
const MAX = 420;

const here = dirname(fileURLToPath(import.meta.url));
const [input] = process.argv.slice(2);
if (!input) {
  throw new Error("Usage: node scripts/extract.mjs <wealth-of-nations.html>");
}
const html = readFileSync(input, "utf8");

const entities = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
};

function decode(s) {
  return s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) =>
      String.fromCodePoint(parseInt(h, 16)),
    )
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&(\w+);/g, (m, n) => entities[n] ?? m);
}

function fold(s) {
  return s
    .replace(/\s*[\u2014\u2015]\s*/g, " - ")
    .replace(/[\u2010-\u2013\u2212]/g, "-")
    .replace(/[\u2018\u2019\u201a\u2032]/g, "'")
    .replace(/[\u201c\u201d\u201e\u2033]/g, '"')
    .replace(/\u2026/g, "...")
    .replace(/[\u00a0\u2009\u202f]/g, " ")
    .replace(/\u00d7/g, "x")
    .replace(/\s+/g, " ")
    .trim();
}

function sentences(text) {
  return (
    text.match(/[^.!?]+(?:[.!?]+["')\]]*|$)\s*/g)?.map((s) => s.trim()) ?? [
      text,
    ]
  );
}

function chunks(text) {
  if (text.length <= MAX) {
    return text.length >= MIN ? [text] : [];
  }
  const out = [];
  let current = "";
  for (const sentence of sentences(text)) {
    if (current && current.length + 1 + sentence.length > MAX) {
      out.push(current);
      current = sentence;
    } else {
      current = current ? `${current} ${sentence}` : sentence;
    }
  }
  if (current) {
    out.push(current);
  }
  return out.filter((c) => c.length >= MIN && c.length <= MAX);
}

const excerpts = [];
let dropped = 0;
// Sections nest (an item can hold parts), so walk the tags in order and
// caption every paragraph with its outermost section.
const stack = [];
const tokenRe =
  /<details class="sec[^"]*" id="([^"]+)" data-title="([^"]*)"[^>]*><summary>([\s\S]*?)<\/summary>|<\/details>|<(pre|blockquote)\b[\s\S]*?<\/\4>|<(p|li)>([\s\S]*?)<\/\5>/g;
for (const m of html.matchAll(tokenRe)) {
  const [token, id, title, summary, , , inner] = m;
  if (id != null) {
    const eyebrow =
      /<span class="eyebrow">([^<]*)<\/span>/.exec(summary)?.[1] ?? "";
    stack.push({
      id,
      title: fold(decode(title)),
      section: fold(decode(eyebrow)),
    });
    continue;
  }
  if (token === "</details>") {
    stack.pop();
    continue;
  }
  if (inner == null || stack.length === 0) {
    continue; // code, quotations, or text outside any section
  }
  const raw = fold(decode(inner.replace(/<[^>]+>/g, "")));
  if (/^\((adapted )?(from )?Smith,/i.test(raw)) {
    continue; // chapter citation line, e.g. "(Adapted from Smith, Book I, ...)"
  }
  if (!/^[\x20-\x7e]*$/.test(raw)) {
    dropped++;
    continue;
  }
  const { section, title: sectionTitle, id: sectionId } = stack[0];
  for (const text of chunks(raw)) {
    excerpts.push({ section, title: sectionTitle, id: sectionId, text });
  }
}

const corpus = {
  id: "wealth-of-nations",
  title: "The Wealth of Nations",
  author: "Adam Smith",
  note: "A modernized rendering of An Inquiry into the Nature and Causes of the Wealth of Nations (1776), which is in the public domain.",
  excerpts,
};
writeFileSync(
  join(here, "../lib/data/wealth-of-nations.json"),
  JSON.stringify(corpus, null, 1) + "\n",
);
console.log(
  `${excerpts.length} excerpts, ${dropped} paragraphs dropped (non-ASCII)`,
);
