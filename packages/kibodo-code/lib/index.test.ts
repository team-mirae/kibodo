import { test } from "node:test";
import { equal, isTrue } from "rich-assert";
import { codeExcerpts, codeSource, excerptUrl, toTypingText } from "./index.ts";

test("corpus is not empty", () => {
  isTrue(codeExcerpts().length >= 100);
});

test("excerpts are printable ASCII", () => {
  for (const { text } of codeExcerpts()) {
    isTrue(/^[\x20-\x7e\n]+$/.test(text));
  }
});

test("excerpts have a sensible size", () => {
  for (const { path, text } of codeExcerpts()) {
    const lines = text.split("\n").length;
    isTrue(lines >= 4 && lines <= 18, `${path}: ${lines} lines`);
    isTrue(
      text.length >= 120 && text.length <= 600,
      `${path}: ${text.length} chars`,
    );
  }
});

test("typing text is a single trimmed line without double spaces", () => {
  for (const excerpt of codeExcerpts()) {
    const typing = toTypingText(excerpt);
    isTrue(!/\s{2}/.test(typing) && !/[\n\t]/.test(typing));
    equal(typing, typing.trim());
    isTrue(typing.length > 0);
  }
});

test("toTypingText collapses whitespace", () => {
  equal(toTypingText({ text: "fn a() {\n    b();\n}\n" }), "fn a() { b(); }");
});

test("excerpts are pinned to a full commit", () => {
  isTrue(/^[0-9a-f]{40}$/.test(codeSource.commit));
  equal(
    excerptUrl({ path: "a/b.rs", startLine: 3, endLine: 9 }),
    `https://github.com/team-mirae/bada/blob/${codeSource.commit}/a/b.rs#L3-L9`,
  );
});
