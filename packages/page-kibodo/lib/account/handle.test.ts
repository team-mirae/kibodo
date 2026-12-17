import { test } from "node:test";
import { equal, isFalse, isTrue } from "rich-assert";
import { checkHandle, isTransientProblem, normalizeHandle } from "./handle.ts";

test("normalize", () => {
  equal(normalizeHandle("  Quiet-Harbor \t"), "quiet-harbor");
});

test("check format", () => {
  for (const handle of ["abc", "quiet-harbor", "a1-b2-c3", "x".repeat(24)]) {
    equal(checkHandle(handle), null, handle);
  }
  const cases: [string, string][] = [
    ["", "too-short"],
    ["ab", "too-short"],
    ["a".repeat(25), "too-long"],
    ["quiet_harbor", "invalid-chars"],
    ["quiet harbor", "invalid-chars"],
    ["Quiet", "invalid-chars"],
    ["kibōdo", "invalid-chars"],
    ["1abc", "start-letter"],
    ["-abc", "start-letter"],
    ["quiet--harbor", "double-hyphen"],
    ["quiet-", "end-hyphen"],
  ];
  for (const [handle, problem] of cases) {
    equal(checkHandle(handle), problem, handle);
  }
});

test("transient problems", () => {
  isTrue(isTransientProblem("too-short"));
  isTrue(isTransientProblem("end-hyphen"));
  isFalse(isTransientProblem("start-letter"));
  isFalse(isTransientProblem("invalid-chars"));
});
