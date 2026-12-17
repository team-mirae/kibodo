import { randomBytes } from "node:crypto";
import { after, before, test } from "node:test";
import { deepEqual, equal, isTrue, match, notEqual } from "rich-assert";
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

/** Registers a new account with a new software authenticator. */
async function register(
  s = newSession(),
  auth = new SoftAuthenticator(testOrigin),
) {
  const options = await s.call("POST", "/webauthn/register/options", {});
  equal(options.status, 200);
  const verify = await s.call(
    "POST",
    "/webauthn/register/verify",
    auth.create(options.json),
  );
  equal(verify.status, 200, JSON.stringify(verify.json));
  return { s, auth, user: verify.json.user as { id: string; name: string } };
}

async function login(s: TestSession, auth: SoftAuthenticator) {
  const options = await s.call("POST", "/webauthn/login/options", {});
  equal(options.status, 200);
  return await s.call("POST", "/webauthn/login/verify", auth.get(options.json));
}

test("registration options for a new user", async () => {
  const s = newSession();
  const { status, json, meta } = await s.call(
    "POST",
    "/webauthn/register/options",
    {},
  );
  equal(status, 200);
  equal(json.rp.name, "kibodo");
  equal(json.rp.id, "localhost");
  match(json.user.name, /^[a-z]+-[a-z]+$/);
  equal(json.attestation, "none");
  equal(json.authenticatorSelection.residentKey, "preferred");
  equal(json.authenticatorSelection.userVerification, "preferred");
  equal(json.authenticatorSelection.authenticatorAttachment, undefined);
  deepEqual(json.excludeCredentials, []);
  // A short-lived session now holds the challenge.
  isTrue(
    meta.session != null && "set" in meta.session && meta.session.maxAge <= 600,
  );
});

test("register, whoami, logout, login", async () => {
  const { s, auth, user } = await register();
  match(user.id, /^[A-Za-z0-9_-]{12}$/);
  match(user.name, /^[a-z]+-[a-z]+$/);

  const who = await s.call("GET", "/session");
  deepEqual(who.json.user.id, user.id);
  deepEqual(who.json.user.name, user.name);

  const out = await s.call("POST", "/webauthn/logout", {});
  equal(out.status, 200);
  deepEqual(out.json, {});
  deepEqual(out.meta.session, { clear: true });
  equal(s.session, null);
  deepEqual((await s.call("GET", "/session")).json, { user: null });

  const verify = await login(s, auth);
  equal(verify.status, 200);
  deepEqual(verify.json, { user });
  deepEqual((await s.call("GET", "/session")).json.user.id, user.id);
});

test("login rotates the session token", async () => {
  const { s, auth } = await register();
  const before = s.session;
  const options = await s.call("POST", "/webauthn/login/options", {});
  const preLogin = s.session;
  equal(preLogin, before); // Reuses the current session for the challenge.
  await s.call("POST", "/webauthn/login/verify", auth.get(options.json));
  notEqual(s.session, before);
  // The old token is dead.
  const old = new TestSession(backend.client);
  old.session = before;
  const who = await old.call("GET", "/session");
  deepEqual(who.json, { user: null });
  deepEqual(who.meta.session, { clear: true });
});

test("add a second credential to a signed-in user", async () => {
  const { s, auth, user } = await register();
  const options = await s.call("POST", "/webauthn/register/options", {});
  equal(options.json.user.name, user.name);
  equal(options.json.excludeCredentials.length, 1);
  equal(
    options.json.excludeCredentials[0].id,
    auth.credentials[0].id.toString("base64url"),
  );
  const key2 = new SoftAuthenticator(testOrigin);
  const verify = await s.call(
    "POST",
    "/webauthn/register/verify",
    key2.create(options.json),
  );
  deepEqual(verify.json, { user });

  const other = newSession();
  deepEqual((await login(other, key2)).json, { user });
});

test("counter is updated and a cloned authenticator is rejected", async () => {
  const { s, auth } = await register();
  equal((await login(s, auth)).status, 200);
  equal((await login(s, auth)).status, 200);
  const stored = backend.db.findCredential(
    auth.credentials[0].id.toString("base64url"),
  )!;
  equal(stored.counter, 2);
  isTrue(stored.lastUsedAt != null);

  auth.credentials[0].counter = 0; // A clone replays an older counter.
  const cloned = await login(s, auth);
  equal(cloned.status, 400);
  match(cloned.json.error, /counter/i);
});

test("authenticators without counters keep working", async () => {
  const { s, auth } = await register();
  auth.counterStep = 0;
  equal((await login(s, auth)).status, 200);
  equal((await login(s, auth)).status, 200);
});

test("unknown credential", async () => {
  await register();
  const s = newSession();
  const stranger = new SoftAuthenticator(testOrigin);
  stranger.create({
    challenge: "x",
    rp: { id: "localhost" },
    user: { id: randomBytes(32).toString("base64url") },
  });
  const res = await login(s, stranger);
  equal(res.status, 400);
  deepEqual(res.json, { error: "Unknown credential" });
  deepEqual((await s.call("GET", "/session")).json, { user: null });
});

test("bad challenge", async () => {
  const s = newSession();
  const auth = new SoftAuthenticator(testOrigin);
  const options = await s.call("POST", "/webauthn/register/options", {});
  const res = await s.call(
    "POST",
    "/webauthn/register/verify",
    auth.create({ ...options.json, challenge: "dGFtcGVyZWQ" }),
  );
  equal(res.status, 400);
  match(res.json.error, /^Registration failed/);
});

test("replayed challenge", async () => {
  const { s, auth } = await register();
  const options = await s.call("POST", "/webauthn/login/options", {});
  const assertion = auth.get(options.json);
  equal(
    (await s.call("POST", "/webauthn/login/verify", assertion)).status,
    200,
  );
  const replay = await s.call("POST", "/webauthn/login/verify", assertion);
  equal(replay.status, 400);
  deepEqual(replay.json, { error: "No pending challenge" });
});

test("failed verification consumes the challenge", async () => {
  const { s, auth } = await register();
  const options = await s.call("POST", "/webauthn/login/options", {});
  const wrongOrigin = auth.get(options.json, { origin: "https://evil.test" });
  equal(
    (await s.call("POST", "/webauthn/login/verify", wrongOrigin)).status,
    400,
  );
  const retry = await s.call(
    "POST",
    "/webauthn/login/verify",
    auth.get(options.json),
  );
  deepEqual(retry.json, { error: "No pending challenge" });
});

test("verify without options", async () => {
  const s = newSession();
  const auth = new SoftAuthenticator(testOrigin);
  const res = await s.call(
    "POST",
    "/webauthn/register/verify",
    auth.create({
      challenge: "x",
      rp: { id: "localhost" },
      user: { id: "AAAA" },
    }),
  );
  equal(res.status, 400);
  deepEqual(res.json, { error: "No pending challenge" });
});

test("expired challenge", async () => {
  let now = Date.now();
  const local = await startTestBackend({}, { now: () => now });
  try {
    const s = new TestSession(local.client);
    const auth = new SoftAuthenticator(testOrigin);
    const options = await s.call("POST", "/webauthn/register/options", {});
    now += 5 * 60 * 1000 + 1;
    const res = await s.call(
      "POST",
      "/webauthn/register/verify",
      auth.create(options.json),
    );
    equal(res.status, 400);
    deepEqual(res.json, { error: "Challenge expired" });
  } finally {
    await local.close();
  }
});

test("invalid credential JSON", async () => {
  const s = newSession();
  await s.call("POST", "/webauthn/login/options", {});
  for (const body of [Buffer.from("nope"), { id: 1 }, { id: "x" }, []]) {
    const res = await s.call("POST", "/webauthn/login/verify", body);
    equal(res.status, 400);
    isTrue(typeof res.json.error === "string");
  }
});

test("settings sync", async () => {
  const { s } = await register();
  deepEqual((await s.call("GET", "/sync/settings")).json, {});
  equal((await s.call("PUT", "/sync/settings", { a: 1 })).status, 204);
  deepEqual((await s.call("GET", "/sync/settings")).json, { a: 1 });
  deepEqual((await s.call("GET", "/session?settings=1")).json.settings, {
    a: 1,
  });
  equal((await s.call("PUT", "/sync/settings", [1])).status, 400);
  equal((await s.call("DELETE", "/sync/settings")).status, 204);
  deepEqual((await s.call("GET", "/sync/settings")).json, {});
});

test("results sync, etag and streaming", async () => {
  const { s } = await register();
  const empty = await s.call("GET", "/sync/data");
  equal(empty.status, 200);
  equal(empty.body.length, 0);

  const a = randomBytes(100_000);
  const b = randomBytes(300_000);
  equal((await s.call("POST", "/sync/data", a)).status, 204);
  equal((await s.call("POST", "/sync/data", b)).status, 204);
  const full = await s.call("GET", "/sync/data");
  equal(full.status, 200);
  equal(full.meta.type, "application/octet-stream");
  equal(full.meta.length, a.length + b.length);
  isTrue(full.body.equals(Buffer.concat([a, b])));
  notEqual(full.meta.etag, empty.meta.etag);

  const cached = await s.call("GET", "/sync/data", undefined, {
    ifNoneMatch: `"${full.meta.etag}"`,
  });
  equal(cached.status, 304);
  equal(cached.body.length, 0);

  equal((await s.call("DELETE", "/sync/data")).status, 204);
  equal((await s.call("GET", "/sync/data")).body.length, 0);
});

test("results quota", async () => {
  const { s } = await register();
  equal((await s.call("POST", "/sync/data", randomBytes(600_000))).status, 204);
  const res = await s.call("POST", "/sync/data", randomBytes(600_000));
  equal(res.status, 413);
});

test("signed-out access is forbidden", async () => {
  const s = newSession();
  for (const [method, path] of [
    ["GET", "/sync/data"],
    ["POST", "/sync/data"],
    ["DELETE", "/sync/data"],
    ["GET", "/sync/settings"],
    ["PUT", "/sync/settings"],
    ["DELETE", "/sync/settings"],
    ["DELETE", "/account"],
  ]) {
    const res = await s.call(method, path, method === "PUT" ? {} : undefined);
    equal(res.status, 403, `${method} ${path}`);
    deepEqual(res.json, { error: "Forbidden" });
  }
});

test("account deletion cascades", async () => {
  const { s, auth } = await register();
  const second = new TestSession(backend.client);
  await login(second, auth);
  await s.call("PUT", "/sync/settings", { a: 1 });
  await s.call("POST", "/sync/data", randomBytes(10));
  const { userId } = backend.db.findCredential(
    auth.credentials[0].id.toString("base64url"),
  )!;
  equal(backend.db.listCredentials(userId).length, 1);
  equal(backend.db.resultStats(userId).count, 1);

  const res = await s.call("DELETE", "/account");
  equal(res.status, 200);
  deepEqual(res.meta.session, { clear: true });

  equal(backend.db.findUser(userId), null);
  deepEqual(backend.db.listCredentials(userId), []);
  equal(backend.db.getSettings(userId), null);
  equal(backend.db.resultStats(userId).count, 0);
  // Every session of the user is gone, not only the current one.
  deepEqual((await second.call("GET", "/session")).json, { user: null });
  equal((await login(newSession(), auth)).status, 400);
});

test("unknown routes", async () => {
  const s = newSession();
  for (const [method, path] of [
    ["GET", "/"],
    ["GET", "/auth/login"],
    ["GET", "/sync/data/abc"],
    ["POST", "/session"],
  ]) {
    equal((await s.call(method, path)).status, 404, `${method} ${path}`);
  }
});

test("health", async () => {
  deepEqual((await newSession().call("GET", "/health")).json, { ok: true });
});
