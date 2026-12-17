import { randomBytes } from "node:crypto";
import { test } from "node:test";
import { deepEqual, equal, isTrue, throws } from "rich-assert";
import {
  type Binding,
  FLAG_FINAL,
  FRAME_HEADER_LENGTH,
  MAX_FRAME_LENGTH,
  Opener,
  openMessage,
  Sealer,
  sealMessage,
} from "./envelope.ts";
import { generateKey, makeKeyRing, parseKey } from "./key.ts";

const key = randomBytes(32);
const otherKey = randomBytes(32);
const binding: Binding = {
  method: "POST",
  path: "/sync/data",
  time: 1700000000000,
  id: "AAAAAAAAAAAAAAAAAAAAAA",
};

test("round trip", () => {
  const body = randomBytes(200_000);
  const sealed = sealMessage(key, "req", binding, { session: "x" }, body);
  const opened = openMessage([key], "req", binding, sealed);
  deepEqual(opened.meta, { session: "x" });
  isTrue(opened.body.equals(body));
  isTrue(opened.key.equals(key));
});

test("round trip without body", () => {
  const sealed = sealMessage(key, "res", binding, { status: 204 });
  const opened = openMessage([key], "res", binding, sealed);
  deepEqual(opened.meta, { status: 204 });
  equal(opened.body.length, 0);
});

test("incremental parsing, byte by byte", () => {
  const body = randomBytes(MAX_FRAME_LENGTH + 10);
  const sealed = sealMessage(key, "req", binding, { a: 1 }, body);
  const opener = new Opener([key], "req", binding);
  const chunks: Buffer[] = [];
  for (let i = 0; i < sealed.length; i += 997) {
    chunks.push(...opener.push(sealed.subarray(i, i + 997)));
  }
  opener.finish();
  isTrue(Buffer.concat(chunks).equals(body));
});

test("fresh nonce per message", () => {
  const a = sealMessage(key, "req", binding, {});
  const b = sealMessage(key, "req", binding, {});
  isTrue(!a.equals(b));
  isTrue(
    !a
      .subarray(5, FRAME_HEADER_LENGTH)
      .equals(b.subarray(5, FRAME_HEADER_LENGTH)),
  );
});

test("plaintext is not visible", () => {
  const sealed = sealMessage(key, "req", binding, { secret: "hunter2" });
  equal(sealed.toString("latin1").includes("hunter2"), false);
});

test("reject wrong key", () => {
  const sealed = sealMessage(key, "req", binding, {});
  throws(() => openMessage([otherKey], "req", binding, sealed), {
    message: "Authentication failed",
  });
});

test("accept previous key during rotation", () => {
  const sealed = sealMessage(otherKey, "req", binding, { a: 1 });
  const opened = openMessage([key, otherKey], "req", binding, sealed);
  isTrue(opened.key.equals(otherKey));
});

for (const [name, changed] of [
  ["method", { ...binding, method: "DELETE" }],
  ["path", { ...binding, path: "/sync/settings" }],
  ["time", { ...binding, time: binding.time + 1 }],
  ["id", { ...binding, id: "BAAAAAAAAAAAAAAAAAAAAA" }],
] as const) {
  test(`reject changed ${name}`, () => {
    const sealed = sealMessage(key, "req", binding, {});
    throws(() => openMessage([key], "req", changed, sealed), {
      message: "Authentication failed",
    });
  });
}

test("reject reflected direction", () => {
  const sealed = sealMessage(key, "req", binding, {});
  throws(() => openMessage([key], "res", binding, sealed), {
    message: "Authentication failed",
  });
});

test("reject tampered ciphertext", () => {
  const sealed = sealMessage(key, "req", binding, { a: 1 }, randomBytes(100));
  for (const offset of [FRAME_HEADER_LENGTH, sealed.length - 1, 6]) {
    const copy = Buffer.from(sealed);
    copy[offset] ^= 1;
    throws(() => openMessage([key], "req", binding, copy));
  }
});

test("reject truncated message", () => {
  const sealer = new Sealer(key, "req", binding);
  const partial = Buffer.concat([
    sealer.meta({}, false),
    sealer.body(Buffer.from("abc"), false),
  ]);
  throws(() => openMessage([key], "req", binding, partial), {
    message: "Truncated message",
  });
});

test("reject dropped final flag", () => {
  const sealed = sealMessage(key, "req", binding, {});
  const copy = Buffer.from(sealed);
  copy[0] &= ~FLAG_FINAL;
  throws(() => openMessage([key], "req", binding, copy), {
    message: "Authentication failed",
  });
});

test("reject reordered frames", () => {
  const sealer = new Sealer(key, "req", binding);
  const meta = sealer.meta({}, false);
  const a = sealer.body(Buffer.from("a"), false);
  const b = sealer.body(Buffer.from("b"), true);
  throws(() => openMessage([key], "req", binding, Buffer.concat([meta, b, a])));
});

test("reject trailing data", () => {
  const sealed = sealMessage(key, "req", binding, {});
  throws(() =>
    openMessage([key], "req", binding, Buffer.concat([sealed, sealed])),
  );
});

test("reject oversized frames before buffering them", () => {
  const header = Buffer.alloc(FRAME_HEADER_LENGTH);
  header.writeUInt32BE(0x7fffffff, 1);
  const opener = new Opener([key], "req", binding);
  throws(() => opener.push(header), { message: "Frame is too large" });
});

test("keys", () => {
  const encoded = generateKey();
  equal(parseKey(encoded).length, 32);
  equal(parseKey(encoded.replace(/\+/g, "-").replace(/\//g, "_")).length, 32);
  throws(() => parseKey("c2hvcnQ="));
  throws(() => parseKey("not base64!"));
  throws(() => parseKey(Buffer.alloc(32).toString("base64")));
  const ring = makeKeyRing(generateKey(), generateKey());
  equal(ring.all.length, 2);
  isTrue(ring.all[0] === ring.current);
});
