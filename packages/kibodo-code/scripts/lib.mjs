import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));

// The bada commit every excerpt is pinned to, and the ranges that must never be used.
export const SOURCE = JSON.parse(
  readFileSync(join(here, "source.json"), "utf8"),
);

export function isExcluded(path, startLine) {
  return SOURCE.exclude.some(
    (e) => e.path === path && e.startLine === startLine,
  );
}

// Reads a file as it is at the pinned commit, whatever the checkout has checked out.
export function readPinned(dir, path) {
  return execFileSync("git", ["-C", dir, "show", `${SOURCE.commit}:${path}`], {
    encoding: "utf8",
    maxBuffer: 64 << 20,
  });
}

const COMMENT = /^\s*(\/\/|\/\*|\*\/|\*(\s|$)|#\[?\s*$)/;

export function languageOf(path) {
  if (path.endsWith(".rs")) return "rust";
  if (path.endsWith(".js")) return "javascript";
  if (path.endsWith(".swift")) return "swift";
  if (/\.(cpp|h)$/.test(path)) return "cpp";
  throw new Error(path);
}

// Returns the excerpt text for a line range, or null if it is unusable.
export function excerptText(srcLines, start, end) {
  let lines = srcLines.slice(start - 1, end);
  if (lines.some((l) => /[^\x20-\x7e]/.test(l))) return null;
  lines = lines.filter((l) => !COMMENT.test(l));
  lines = lines.map((l) => l.replace(/\s+$/, ""));
  while (lines.length && lines[0] === "") lines.shift();
  while (lines.length && lines[lines.length - 1] === "") lines.pop();
  if (lines.some((l) => l === "")) return null;
  const indent = Math.min(...lines.map((l) => l.match(/^ */)[0].length));
  const text = lines.map((l) => l.slice(indent)).join("\n");
  const n = lines.length;
  if (n < 4 || n > 18 || text.length < 120 || text.length > 600) return null;
  return text;
}

export function readLines(dir, path) {
  return readPinned(dir, path).split("\n");
}
