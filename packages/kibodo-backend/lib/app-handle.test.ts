import { randomBytes } from "node:crypto";
import { after, before, test } from "node:test";
import { deepEqual, equal, isNull, isTrue, match, notEqual } from "rich-assert";
import { checkHandle, isReservedHandle } from "./handle.ts";
import { SoftAuthenticator } from "./testing/authenticator.ts";
import {
  startTestBackend,
  type TestBackend,
  testOrigin,
  TestSession,
} from "./testing/backend.ts";

let backend: TestBackend;

before(async () => {
  backend = await startTestBackend();
});

after(async () => {
  await backend.close();
});

function newSession(): TestSession {
  return new TestSession(backend.client);
}

function unique(prefix: string): string {
  return `${prefix}-${randomBytes(4).toString("hex").replace(/\d/g, "x")}`;
}

/** Inserts a user directly, as if registered elsewhere in the meantime. */
function insertUser(name: string) {
  return backend.db.insertUser({
    publicId: randomBytes(9).toString("base64url"),
    webauthnUserId: randomBytes(32).toString("base64url"),
    name,
    createdAt: Date.now(),
  });
}

async function options(s: TestSession, body: unknown = {}) {
  return await s.call("POST", "/webauthn/register/options", body);
}

async function verify(
  s: TestSession,
  json: any,
  auth = new SoftAuthenticator(testOrigin),
) {
  return await s.call("POST", "/webauthn/register/verify", auth.create(json));
}

async function register(body: unknown = {}, s = newSession()) {
  const o = await options(s, body);
  equal(o.status, 200, JSON.stringify(o.json));
  const v = await verify(s, o.json);
  equal(v.status, 200, JSON.stringify(v.json));
  return { s, user: v.json.user as { id: string; name: string } };
}

test("a chosen handle", async () => {
  const handle = unique("lucky-otter");
  const s = newSession();
  const o = await options(s, { handle: `  ${handle.toUpperCase()} ` });
  equal(o.status, 200);
  equal(o.json.user.name, handle);
  equal(o.json.user.displayName, handle);
  const v = await verify(s, o.json);
  equal(v.status, 200);
  equal(v.json.user.name, handle);
  equal((await s.call("GET", "/session")).json.user.name, handle);
});

test("no handle gives a random one", async () => {
  for (const body of [
    {},
    { handle: "" },
    { handle: "   " },
    { handle: null },
  ]) {
    const { user } = await register(body);
    match(user.name, /^[a-z]{3,8}-[a-z]{3,8}$/);
  }
  // An empty body also works.
  const s = newSession();
  const o = await s.call("POST", "/webauthn/register/options");
  equal(o.status, 200);
  match(o.json.user.name, /^[a-z]{3,8}-[a-z]{3,8}$/);
});

test("invalid handles", async () => {
  const cases: [unknown, string][] = [
    ["ab", "Use at least 3 characters."],
    ["a".repeat(25), "Use at most 24 characters."],
    ["quiet_harbor", "Use only letters a–z, digits and hyphens."],
    ["1quiet", "Start with a letter."],
    ["quiet--harbor", "Use single hyphens only."],
    ["quiet-", "Do not end with a hyphen."],
    ["dumb-otter", "That handle is not allowed."],
    [42, "The handle must be a string."],
  ];
  for (const [handle, message] of cases) {
    const s = newSession();
    const res = await options(s, { handle });
    equal(res.status, 400, String(handle));
    deepEqual(res.json, { error: "invalid-handle", message });
    // Nothing is stored.
    isNull(res.meta.session ?? null);
  }
  const res = await options(newSession(), []);
  equal(res.status, 400);
  deepEqual(res.json, { error: "Invalid JSON" });
});

test("a taken handle, regardless of case", async () => {
  const handle = unique("brave-falcon");
  await register({ handle });
  for (const h of [handle, handle.toUpperCase(), ` ${handle} `]) {
    const res = await options(newSession(), { handle: h });
    equal(res.status, 409);
    deepEqual(res.json, { error: "handle-taken" });
  }
});

test("reserved handles", async () => {
  for (const handle of ["admin", "Root", "kibodo", "support", "kibodo-team"]) {
    const res = await options(newSession(), { handle });
    equal(res.status, 409, handle);
    deepEqual(res.json, { error: "handle-taken" });
  }
});

test("a pending registration holds its handle", async () => {
  let now = Date.now();
  const local = await startTestBackend({}, { now: () => now });
  try {
    const a = new TestSession(local.client);
    const b = new TestSession(local.client);
    const first = await a.call("POST", "/webauthn/register/options", {
      handle: "calm-harbor",
    });
    equal(first.status, 200);
    // Somebody else cannot take it meanwhile.
    const taken = await b.call("POST", "/webauthn/register/options", {
      handle: "Calm-Harbor",
    });
    equal(taken.status, 409);
    // The same session may ask again for the same handle.
    const again = await a.call("POST", "/webauthn/register/options", {
      handle: "calm-harbor",
    });
    equal(again.status, 200);
    // Asking for another handle releases the first one.
    const other = await a.call("POST", "/webauthn/register/options", {
      handle: "calm-meadow",
    });
    equal(other.status, 200);
    const released = await b.call("POST", "/webauthn/register/options", {
      handle: "calm-harbor",
    });
    equal(released.status, 200);
    // An abandoned reservation expires with its challenge.
    now += 5 * 60 * 1000 + 1;
    const expired = await b.call("POST", "/webauthn/register/options", {
      handle: "calm-meadow",
    });
    equal(expired.status, 200);
    const verified = await b.call(
      "POST",
      "/webauthn/register/verify",
      new SoftAuthenticator(testOrigin).create(expired.json),
    );
    equal(verified.json.user.name, "calm-meadow");
    // The verified account released its reservation.
    equal(
      (
        local.db.db
          .prepare(
            "SELECT count(*) AS n FROM handle_reservation WHERE handle = ?",
          )
          .get("calm-meadow") as { n: number }
      ).n,
      0,
    );
  } finally {
    await local.close();
  }
});

test("a chosen handle taken before the verification", async () => {
  const handle = unique("quiet-harbor");
  const s = newSession();
  const o = await options(s, { handle });
  equal(o.status, 200);
  insertUser(handle.toUpperCase());
  const v = await verify(s, o.json);
  equal(v.status, 409);
  deepEqual(v.json, { error: "handle-taken" });
  // No account was created, the session is still signed out.
  equal((await s.call("GET", "/session")).json.user, null);
});

test("a random handle taken before the verification", async () => {
  const s = newSession();
  const o = await options(s, {});
  equal(o.status, 200);
  const taken = o.json.user.name as string;
  insertUser(taken);
  const v = await verify(s, o.json);
  equal(v.status, 200);
  notEqual(v.json.user.name, taken);
  match(v.json.user.name, /^[a-z]+-[a-z]+(-\d{2,3})?$/);
});

test("a signed-in user adding a credential keeps the handle", async () => {
  const { s, user } = await register();
  const o = await options(s, { handle: "--not valid--" });
  equal(o.status, 200);
  equal(o.json.user.name, user.name);
  const v = await verify(s, o.json);
  deepEqual(v.json, { user });
});

test("handle suggestion", async () => {
  const s = newSession();
  const seen = new Set<string>();
  for (let i = 0; i < 20; i++) {
    const res = await s.call("GET", "/handle/suggestion");
    equal(res.status, 200);
    const { handle } = res.json as { handle: string };
    match(handle, /^[a-z]{3,8}-[a-z]{3,8}$/);
    equal(checkHandle(handle), null);
    isTrue(!isReservedHandle(handle));
    isNull(backend.db.findUserByHandle(handle));
    seen.add(handle);
    // No session is needed or created.
    isNull(res.meta.session ?? null);
  }
  isTrue(seen.size > 1);
});

test("handle checks answer no sooner than the floor, whatever the outcome", async () => {
  const slow = await startTestBackend({ handleCheckMinMs: 150 });
  try {
    const taken = unique("floor");
    // Take the handle first.
    await new TestSession(slow.client).call(
      "POST",
      "/webauthn/register/options",
      {
        handle: taken,
      },
    );
    for (const [handle, status] of [
      [unique("free"), 200],
      [taken, 409],
      ["admin", 409],
      ["sudo", 409],
      ["ab", 400],
    ] as const) {
      const started = performance.now();
      const response = await new TestSession(slow.client).call(
        "POST",
        "/webauthn/register/options",
        { handle },
      );
      const elapsed = performance.now() - started;
      equal(response.status, status, handle);
      isTrue(elapsed >= 145, `${handle}: ${Math.round(elapsed)} ms`);
    }
  } finally {
    await slow.close();
  }
});
