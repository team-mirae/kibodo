import { after, before, test } from "node:test";
import { Application } from "@fastr/core";
import { SoftAuthenticator } from "@keybr/kibodo-backend/lib/testing/authenticator.ts";
import {
  startTestBackend,
  type TestBackend,
  testOrigin,
} from "@keybr/kibodo-backend/lib/testing/backend.ts";
import { generateKey, LinkClient, makeKeyRing } from "@keybr/kibodo-link";
import { ResultFaker } from "@keybr/result";
import { formatMessage, parseFile } from "@keybr/result-io";
import { deepEqual, equal, isTrue, match } from "rich-assert";
import { kMain } from "../module.ts";
import { TestContext } from "../test/context.ts";
import { startApp, type TestRequest } from "../test/request.ts";

// The frontend origin, which is also the WebAuthn origin.
process.env.APP_URL = `${testOrigin}/`;

const faker = new ResultFaker();

let backend: TestBackend;
let context: TestContext;

before(async () => {
  backend = await startTestBackend();
  // A separate link client, the frontend server only shares the key.
  context = new TestContext(
    new LinkClient({ url: backend.url, keys: backend.config.keys }),
  );
});

after(async () => {
  context.get(LinkClient).close();
  await backend.close();
});

function browser(): TestRequest {
  return startApp(context.get(Application, kMain));
}

async function json(response: { body: { json<T>(): Promise<T> } }) {
  return await response.body.json<any>();
}

/** Signs up in the given browser with a new authenticator. */
async function register(
  req: TestRequest,
  auth = new SoftAuthenticator(testOrigin),
) {
  const options = await req.POST("/_/webauthn/register/options").send({});
  equal(options.status, 200);
  const verify = await req
    .POST("/_/webauthn/register/verify")
    .send(auth.create(await json(options)));
  equal(verify.status, 200);
  const { user } = await json(verify);
  return { auth, user: user as { id: string; name: string } };
}

test("whoami when signed out", async () => {
  const req = browser();
  const response = await req.GET("/_/whoami").send();
  equal(response.status, 200);
  match(response.headers.get("Content-Type")!, /^application\/json(;|$)/);
  equal(response.headers.get("Cache-Control"), "private, no-cache");
  equal(response.headers.get("Set-Cookie"), null);
  deepEqual(await json(response), { user: null });
});

test("register, whoami, logout, login", async () => {
  const req = browser();

  const options = await req.POST("/_/webauthn/register/options").send({});
  equal(options.status, 200);
  const cookie = options.headers.get("Set-Cookie")!;
  match(cookie, /^kibodo_session=[A-Za-z0-9_-]{43};/);
  match(cookie, /HttpOnly/);
  match(cookie, /SameSite=Lax/);
  match(cookie, /Path=\//);
  const auth = new SoftAuthenticator(testOrigin);
  const verify = await req
    .POST("/_/webauthn/register/verify")
    .send(auth.create(await json(options)));
  equal(verify.status, 200);
  const { user } = await json(verify);
  match(user.id, /\S+/);
  match(user.name, /^[a-z]+-[a-z]+$/);

  const who = await json(await req.GET("/_/whoami").send());
  equal(who.user.id, user.id);
  equal(who.user.name, user.name);

  const logout = await req.POST("/_/webauthn/logout").send({});
  equal(logout.status, 200);
  deepEqual(await json(logout), {});
  match(logout.headers.get("Set-Cookie")!, /^kibodo_session=;/);
  deepEqual(await json(await req.GET("/_/whoami").send()), { user: null });

  const loginOptions = await req.POST("/_/webauthn/login/options").send({});
  equal(loginOptions.status, 200);
  const loginJson = await json(loginOptions);
  deepEqual(loginJson.allowCredentials, []);
  const login = await req
    .POST("/_/webauthn/login/verify")
    .send(auth.get(loginJson));
  equal(login.status, 200);
  equal((await json(login)).user.id, user.id);
  equal((await json(await req.GET("/_/whoami").send())).user.id, user.id);
});

test("verification errors pass through as JSON", async () => {
  const req = browser();
  const response = await req
    .POST("/_/webauthn/login/verify")
    .send({ id: "AAAA", rawId: "AAAA", type: "public-key", response: {} });
  equal(response.status, 400);
  match(response.headers.get("Content-Type")!, /^application\/json(;|$)/);
  deepEqual(await json(response), { error: "No pending challenge" });
});

test("settings sync", async () => {
  const req = browser();
  await register(req);

  deepEqual(await json(await req.GET("/_/sync/settings").send()), {});
  equal((await req.PUT("/_/sync/settings").send({ a: 1 })).status, 204);
  deepEqual(await json(await req.GET("/_/sync/settings").send()), { a: 1 });
  equal((await req.DELETE("/_/sync/settings").send()).status, 204);
  deepEqual(await json(await req.GET("/_/sync/settings").send()), {});
});

test("opted-out visits are only counted", async () => {
  const req = browser();
  await register(req);
  const total = () =>
    backend.db.listPageVisits().reduce((sum, { count }) => sum + count, 0);
  const before = total();
  const response = await req.POST("/_/visit?a=1").send({ page: "/about" });
  equal(response.status, 204);
  equal(response.headers.get("Set-Cookie"), null);
  equal(total(), before + 1);
  deepEqual(Object.keys(backend.db.listPageVisits()[0]), ["day", "count"]);

  const cross = await req
    .POST("/_/visit")
    .header("Origin", "https://evil.example")
    .send({});
  equal(cross.status, 403);
  equal(total(), before + 1);
});

test("results sync", async () => {
  const req = browser();
  await register(req);

  const empty = await req.GET("/_/sync/data").send();
  equal(empty.status, 200);
  equal(empty.headers.get("Content-Type"), "application/octet-stream");
  equal((await empty.body.buffer()).length, 0);

  const a = [faker.nextResult(), faker.nextResult()];
  const b = [faker.nextResult()];
  equal((await req.POST("/_/sync/data").send(formatMessage(a))).status, 204);
  equal((await req.POST("/_/sync/data").send(formatMessage(b))).status, 204);

  const full = await req.GET("/_/sync/data").send();
  equal(full.status, 200);
  equal(full.headers.get("Content-Type"), "application/octet-stream");
  equal(full.headers.get("Content-Encoding"), null);
  equal(full.headers.get("Cache-Control"), "private, no-cache");
  const etag = full.headers.get("ETag")!;
  match(etag, /^"[A-Za-z0-9_-]+"$/);
  const data = await full.body.buffer();
  equal(Number(full.headers.get("Content-Length")), data.length);
  deepEqual(
    [...parseFile(data)].map((r) => r.timeStamp),
    [...a, ...b].map((r) => r.timeStamp),
  );

  const cached = await req
    .GET("/_/sync/data")
    .header("If-None-Match", etag)
    .send();
  equal(cached.status, 304);

  equal((await req.DELETE("/_/sync/data").send()).status, 204);
  equal((await (await req.GET("/_/sync/data").send()).body.buffer()).length, 0);
});

test("invalid results are rejected before reaching the backend", async () => {
  const req = browser();
  await register(req);
  const response = await req.POST("/_/sync/data").send(Buffer.from("garbage"));
  equal(response.status, 400);
  deepEqual(await json(response), { error: "Invalid results" });
});

test("signed-out sync is forbidden", async () => {
  const req = browser();
  const body = formatMessage([faker.nextResult()]);
  for (const [method, path, data] of [
    ["GET", "/_/sync/data", undefined],
    ["POST", "/_/sync/data", body],
    ["DELETE", "/_/sync/data", undefined],
    ["GET", "/_/sync/settings", undefined],
    ["PUT", "/_/sync/settings", { a: 1 }],
    ["DELETE", "/_/sync/settings", undefined],
    ["DELETE", "/_/account", undefined],
  ] as const) {
    const response = await req.method(method, path).send(data as any);
    equal(response.status, 403, `${method} ${path}`);
    deepEqual(await json(response), { error: "Forbidden" });
  }
});

test("account deletion", async () => {
  const req = browser();
  const { auth } = await register(req);
  equal((await req.PUT("/_/sync/settings").send({ a: 1 })).status, 204);

  const response = await req.DELETE("/_/account").send();
  equal(response.status, 200);
  deepEqual(await json(response), {});
  match(response.headers.get("Set-Cookie")!, /^kibodo_session=;/);
  deepEqual(await json(await req.GET("/_/whoami").send()), { user: null });

  // The credential is gone with the account.
  const options = await json(
    await req.POST("/_/webauthn/login/options").send({}),
  );
  const login = await req
    .POST("/_/webauthn/login/verify")
    .send(auth.get(options));
  equal(login.status, 400);
  deepEqual(await json(login), { error: "Unknown credential" });
});

test("sessions are per browser", async () => {
  const alice = browser();
  const bob = browser();
  const { user } = await register(alice);
  equal((await json(await alice.GET("/_/whoami").send())).user.id, user.id);
  deepEqual(await json(await bob.GET("/_/whoami").send()), { user: null });
});

test("cross-origin requests are rejected", async () => {
  const req = browser();
  const response = await req
    .POST("/_/webauthn/register/options")
    .header("Origin", "https://evil.example")
    .send({});
  equal(response.status, 403);
  deepEqual(await json(response), { error: "Forbidden" });
  equal(response.headers.get("Set-Cookie"), null);
});

test("handle suggestion", async () => {
  const req = browser();
  const response = await req.GET("/_/webauthn/handle-suggestion").send();
  equal(response.status, 200);
  match(response.headers.get("Content-Type")!, /^application\/json(;|$)/);
  equal(response.headers.get("Cache-Control"), "no-store");
  equal(response.headers.get("Set-Cookie"), null);
  const { handle } = await json(response);
  match(handle, /^[a-z]{3,8}-[a-z]{3,8}$/);

  const cross = await req
    .GET("/_/webauthn/handle-suggestion")
    .header("Origin", "https://evil.example")
    .send();
  equal(cross.status, 403);
  deepEqual(await json(cross), { error: "Forbidden" });
});

test("sign up with a chosen handle", async () => {
  const req = browser();
  const handle = `kind-heron-${Date.now().toString(36).replace(/\d/g, "x")}`;
  const options = await req
    .POST("/_/webauthn/register/options")
    .send({ handle: handle.toUpperCase() });
  equal(options.status, 200);
  const auth = new SoftAuthenticator(testOrigin);
  const verify = await req
    .POST("/_/webauthn/register/verify")
    .send(auth.create(await json(options)));
  equal(verify.status, 200);
  equal((await json(verify)).user.name, handle);

  const other = browser();
  const taken = await other
    .POST("/_/webauthn/register/options")
    .send({ handle });
  equal(taken.status, 409);
  deepEqual(await json(taken), { error: "handle-taken" });

  const invalid = await other
    .POST("/_/webauthn/register/options")
    .send({ handle: "9lives" });
  equal(invalid.status, 400);
  deepEqual(await json(invalid), {
    error: "invalid-handle",
    message: "Start with a letter.",
  });
});

test("oversized bodies are rejected", async () => {
  const req = browser();
  const response = await req
    .POST("/_/webauthn/register/verify")
    .send(Buffer.alloc(64 * 1024 + 1, 0x20));
  equal(response.status, 413);
  deepEqual(await json(response), { error: "Too large" });
});

test("backend down", async () => {
  const down = new TestContext(
    new LinkClient({
      url: "http://127.0.0.1:9/",
      keys: backend.config.keys,
      timeoutMs: 1000,
    }),
  );
  const req = startApp(down.get(Application, kMain));
  const response = await req.GET("/_/whoami").send();
  equal(response.status, 502);
  match(response.headers.get("Content-Type")!, /^application\/json(;|$)/);
  deepEqual(await json(response), { error: "Backend unavailable" });
});

test("backend with a different key", async () => {
  const wrong = new TestContext(
    new LinkClient({ url: backend.url, keys: makeKeyRing(generateKey()) }),
  );
  const req = startApp(wrong.get(Application, kMain));
  const response = await req.POST("/_/webauthn/register/options").send({});
  equal(response.status, 502);
  deepEqual(await json(response), { error: "Backend unavailable" });
  equal(response.headers.get("Set-Cookie"), null);
});

test("removed routes are gone", async () => {
  const req = browser();
  for (const [method, path] of [
    ["GET", "/auth/oauth-init/google"],
    ["GET", "/auth/oauth-callback/google"],
    ["POST", "/auth/login/register-email"],
    ["GET", "/login/abcdefghijklmnopqrstuvwxyz"],
    ["GET", "/auth/logout"],
    ["PATCH", "/_/account"],
    ["POST", "/_/checkout"],
    ["GET", "/_/high-scores"],
    ["GET", "/_/profile/abc"],
    ["GET", "/_/sync/data/abc"],
    ["GET", "/_/game/server"],
    ["GET", "/_/game/stats"],
  ] as const) {
    const response = await req.method(method, path).send();
    isTrue(
      response.status === 404 || response.status === 405,
      `${method} ${path}`,
    );
  }
});
