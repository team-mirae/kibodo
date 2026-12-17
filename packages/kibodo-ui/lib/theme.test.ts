import { test } from "node:test";
import { equal } from "rich-assert";
import { themeBootScript, toTheme } from "./theme.ts";

test("unknown themes fall back to system", () => {
  equal(toTheme("dark"), "dark");
  equal(toTheme("light"), "light");
  equal(toTheme("system"), "system");
  equal(toTheme("blue"), "system");
  equal(toTheme(undefined), "system");
});

test("the boot script applies a stored theme and ignores bad data", () => {
  const run = (stored: string | null) => {
    const root = { dataset: {} as Record<string, string> };
    const document = { documentElement: root };
    const localStorage = { getItem: () => stored };
    new Function("document", "localStorage", themeBootScript)(
      document,
      localStorage,
    );
    return root.dataset.theme;
  };
  equal(run(JSON.stringify({ "kibodo.theme": "dark" })), "dark");
  equal(run(JSON.stringify({ "kibodo.theme": "light" })), "light");
  equal(run(JSON.stringify({ "kibodo.theme": "system" })), undefined);
  equal(run("not json"), undefined);
  equal(run(null), undefined);
});
