import { readFileSync } from "node:fs";
import { test } from "node:test";
import { equal, isTrue } from "rich-assert";
import { about } from "./text.ts";

test("changes mention the code mode and the word lists", () => {
  isTrue(about.changes.some((line) => line.startsWith("New code mode")));
  isTrue(
    about.changes.some((line) =>
      line.endsWith("the original list remains as the classic mode."),
    ),
  );
});

test("US spelling", () => {
  const text = JSON.stringify(about);
  for (const word of [
    "colour",
    "favourite",
    "licence",
    "organis",
    "recognis",
  ]) {
    equal(text.toLowerCase().includes(word), false, word);
  }
});

test("no markup in the copy", () => {
  const text = JSON.stringify(about);
  equal(/<[a-z]/i.test(text), false);
  equal(
    readFileSync(new URL("./text.ts", import.meta.url), "utf8").includes("<b>"),
    false,
  );
});
