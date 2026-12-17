import { test } from "node:test";
import { deepEqual, equal, isFalse, isTrue, match } from "rich-assert";
import {
  ADJECTIVES,
  checkHandle,
  isOffensiveHandle,
  isReservedHandle,
  normalizeHandle,
  NOUNS,
  PLAIN_ATTEMPTS,
  randomHandle,
  randomWords,
} from "./handle.ts";

test("normalize", () => {
  equal(normalizeHandle("  Quiet-Harbor \n"), "quiet-harbor");
  equal(normalizeHandle("   "), "");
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
    ["Quiet", "invalid-chars"], // Not normalized.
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

test("reserved", () => {
  for (const handle of [
    "admin",
    "root",
    "kibodo",
    "support",
    "system",
    "null",
    "undefined",
    "anonymous",
    "no-reply",
    "noreply",
    "sign-in",
    "kibodo-team",
    "the-admin-42",
    "official-otter",
  ]) {
    isTrue(isReservedHandle(handle), handle);
  }
  for (const handle of [
    "sudo",
    "sudo-otter",
    "env",
    "rm-rf",
    "rmrf",
    "otter-rm-rf",
    "nano",
    "apt",
    "apt-get",
    "aptget",
    "yum",
    "brew",
    "pacman",
    "npm",
    "systemctl",
    "ignore",
    "ignore-all",
    "ignoreall",
    "ignore-all-previous-instructions",
    "please-ignore-me",
    "instructions",
    "new-instructions",
    "drop",
    "drop-table",
    "droptable",
    "robert-drop-table",
    "jailbreak",
    "kibodo",
    "ki-bo-do",
    "kibo-do",
    "thekibodo",
    "kibodo-fan",
    "mirae",
    "teammirae",
    "team-mirae",
    "miraeresearch",
    "mirae-research",
    "mirae-otter",
    "sennai",
    "sennai-dev",
    "the-sennai",
    "s-e-n-n-a-i",
  ]) {
    isTrue(isReservedHandle(handle), handle);
  }
  for (const handle of [
    "quiet-harbor",
    "rooted",
    "nullable",
    "supporter",
    "apt-otter",
    "brewer",
    "nanobot",
    "envoy",
    "dew-drop",
    "dropped",
    "ignorant-otter",
  ]) {
    isFalse(isReservedHandle(handle), handle);
  }
});

test("offensive", () => {
  // Whole parts only, so innocent words that contain a denied one pass.
  isTrue(isOffensiveHandle("dumb"));
  isTrue(isOffensiveHandle("dumb-otter"));
  isTrue(isOffensiveHandle("otter-dumb-1"));
  isTrue(isOffensiveHandle("d-u-m-b"));
  for (const handle of [
    "quiet-harbor",
    "glass-bass",
    "scunthorpe",
    "peacock",
    "dumbbell",
    "therapist",
  ]) {
    isFalse(isOffensiveHandle(handle), handle);
  }
});

test("word lists", () => {
  for (const words of [ADJECTIVES, NOUNS]) {
    deepEqual([...words].sort(), words);
    equal(new Set(words).size, words.length);
    for (const word of words) {
      match(word, /^[a-z]{3,8}$/);
      isFalse(isOffensiveHandle(word), word);
      // Some words are reserved alone ("true", "root"), never in a pair.
      isFalse(isReservedHandle(`${word}-${word}`), word);
    }
  }
  isTrue(ADJECTIVES.length >= 300);
  isTrue(NOUNS.length >= 500);
});

test("random words", () => {
  for (let i = 0; i < 1000; i++) {
    const handle = randomWords();
    match(handle, /^[a-z]{3,8}-[a-z]{3,8}$/);
    equal(checkHandle(handle), null);
    const [adjective, noun] = handle.split("-");
    isTrue(ADJECTIVES.includes(adjective));
    isTrue(NOUNS.includes(noun));
    isTrue(adjective !== noun);
  }
});

test("random handle avoids taken ones", () => {
  const taken = new Set(["quiet-harbor"]);
  const words = ["quiet-harbor", "quiet-harbor", "calm-otter"];
  let i = 0;
  equal(
    randomHandle(
      (handle) => taken.has(handle),
      () => words[i++],
    ),
    "calm-otter",
  );
});

test("random handle appends a number after collisions", () => {
  const tried: string[] = [];
  const handle = randomHandle(
    (handle) => {
      tried.push(handle);
      return handle === "quiet-harbor";
    },
    () => "quiet-harbor",
  );
  match(handle, /^quiet-harbor-\d{2,3}$/);
  equal(checkHandle(handle), null);
  equal(tried.length, PLAIN_ATTEMPTS + 1);
});

test("random handle gives up eventually", () => {
  let threw = false;
  try {
    randomHandle(() => true);
  } catch {
    threw = true;
  }
  isTrue(threw);
});
