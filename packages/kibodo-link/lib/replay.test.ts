import { test } from "node:test";
import { equal } from "rich-assert";
import { ReplayGuard } from "./replay.ts";

test("accept once, reject replays", () => {
  let now = 1_000_000;
  const guard = new ReplayGuard({ now: () => now });
  equal(guard.accept("a", now), "ok");
  equal(guard.accept("a", now), "replay");
  equal(guard.accept("b", now - 1000), "ok");
  now += 30_000;
  equal(guard.accept("a", now - 30_000), "replay");
});

test("reject clock skew", () => {
  const now = 1_000_000;
  const guard = new ReplayGuard({ now: () => now });
  equal(guard.accept("a", now - 60_001), "skew");
  equal(guard.accept("b", now + 60_001), "skew");
  equal(guard.accept("c", now + 60_000), "ok");
  equal(guard.size, 1);
});

test("forget ids once they can no longer pass the skew check", () => {
  let now = 1_000_000;
  const guard = new ReplayGuard({ now: () => now });
  equal(guard.accept("a", now), "ok");
  now += 60_001;
  equal(guard.accept("b", now), "ok");
  equal(guard.size, 1);
  // A replay of "a" is now rejected by the skew check instead.
  equal(guard.accept("a", now - 60_001), "skew");
});

test("fail closed when full", () => {
  let now = 1_000_000;
  const guard = new ReplayGuard({ now: () => now, maxEntries: 2 });
  equal(guard.accept("a", now), "ok");
  equal(guard.accept("b", now), "ok");
  equal(guard.accept("c", now), "full");
  now += 60_001;
  equal(guard.accept("c", now), "ok");
});
