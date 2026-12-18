import { test } from "node:test";
import { equal, isFalse, isTrue } from "rich-assert";
import { altShortcut, isApple, isAppleTouch } from "./platform.ts";

test("detect apple platforms", () => {
  isTrue(isApple("MacIntel"));
  isTrue(isApple("iPad"));
  isFalse(isApple("Win32"));
  isFalse(isApple("Linux x86_64"));
});

test("detect iphone and ipad", () => {
  isTrue(isAppleTouch("iPhone", 5));
  isTrue(isAppleTouch("iPad", 5));
  isTrue(isAppleTouch("MacIntel", 5)); // iPadOS
  isFalse(isAppleTouch("MacIntel", 0));
  isFalse(isAppleTouch("Win32", 10));
});

test("format alt shortcuts", () => {
  equal(altShortcut("1", true), "⌥1");
  equal(altShortcut("1", false), "Alt+1");
});
