// Lists candidate ranges (whole functions/types) per file. Usage: node find-candidates.mjs <bada-dir> <path>...
import { excerptText, readLines } from "./lib.mjs";

const DECL =
  /^\s*(pub(\([a-z]+\))? )?(async )?(const )?(unsafe )?(fn|struct|enum|impl|trait|function|class|static func|func|private func|final class|struct|enum|extension|inline|static|void|bool|int|std::\w+|auto|const)\b.*[{(]\s*$/;

const [dir, ...paths] = process.argv.slice(2);
for (const path of paths) {
  const lines = readLines(dir, path);
  let skipFrom = lines.findIndex((l) => /^#\[cfg\(test\)\]/.test(l));
  if (skipFrom < 0) skipFrom = lines.length;
  const out = [];
  const loose = path.endsWith(".js");
  for (let i = 0; i < skipFrom; i++) {
    if (
      loose
        ? !/^\s*\S.*\{\s*$/.test(lines[i]) || /^\s*(\}|else)/.test(lines[i])
        : !DECL.test(lines[i])
    )
      continue;
    let depth = 0,
      opened = false,
      j = i;
    for (; j < Math.min(lines.length, i + 40); j++) {
      const s = lines[j]
        .replace(/"(\\.|[^"\\])*"/g, '""')
        .replace(/\/\/.*$/, "");
      for (const c of s) {
        if (c === "{") {
          depth++;
          opened = true;
        } else if (c === "}") depth--;
      }
      if (opened && depth <= 0) break;
    }
    if (!opened || depth > 0) continue;
    const text = excerptText(lines, i + 1, j + 1);
    if (text) out.push([i + 1, j + 1, text.length]);
  }
  console.log(JSON.stringify({ path, candidates: out }));
}
