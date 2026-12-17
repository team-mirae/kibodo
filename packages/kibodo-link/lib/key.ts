import { randomBytes } from "node:crypto";

/** The length of an AES-256 key in bytes. */
export const KEY_LENGTH = 32;

/** The current key followed by zero or more previous keys accepted during rotation. */
export type KeyRing = {
  /** The key used to seal new requests. */
  readonly current: Buffer;
  /** All keys accepted when opening a message, the current key first. */
  readonly all: readonly Buffer[];
};

/** Generates a new random shared key, encoded as base64. */
export function generateKey(): string {
  return randomBytes(KEY_LENGTH).toString("base64");
}

/** Decodes a base64 (or base64url) encoded 32-byte key. */
export function parseKey(value: string, name = "key"): Buffer {
  const text = value.trim();
  if (!/^[A-Za-z0-9+/_-]+={0,2}$/.test(text)) {
    throw new TypeError(`${name} must be base64-encoded`);
  }
  const key = Buffer.from(text.replace(/-/g, "+").replace(/_/g, "/"), "base64");
  if (key.length !== KEY_LENGTH) {
    throw new TypeError(
      `${name} must be exactly ${KEY_LENGTH} bytes, got ${key.length}`,
    );
  }
  if (key.every((b) => b === 0)) {
    throw new TypeError(`${name} must not be all zeros`);
  }
  return key;
}

/** Builds a key ring from a current key and an optional previous key. */
export function makeKeyRing(
  current: string,
  previous: string | null = null,
): KeyRing {
  const currentKey = parseKey(current, "KIBODO_SHARED_KEY");
  const all = [currentKey];
  if (previous) {
    const previousKey = parseKey(previous, "KIBODO_SHARED_KEY_PREVIOUS");
    if (!previousKey.equals(currentKey)) {
      all.push(previousKey);
    }
  }
  return { current: currentKey, all };
}

/** Builds a key ring from `KIBODO_SHARED_KEY` and `KIBODO_SHARED_KEY_PREVIOUS`. */
export function keyRingFromEnv(env: NodeJS.ProcessEnv = process.env): KeyRing {
  const current = env.KIBODO_SHARED_KEY;
  if (!current) {
    throw new TypeError("KIBODO_SHARED_KEY is not set");
  }
  return makeKeyRing(current, env.KIBODO_SHARED_KEY_PREVIOUS || null);
}
