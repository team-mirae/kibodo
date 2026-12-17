import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

// Wire format of a sealed message (request or response body):
//
//   frame*  where  frame = flags(u8) | length(u32 BE) | nonce(12) | ciphertext(length) | tag(16)
//
// Every frame is sealed with AES-256-GCM under a fresh random 12-byte nonce.
// The additional authenticated data of every frame binds the protocol version,
// the direction (request or response), the HTTP method, the path, the
// timestamp and the request id, plus the frame index and its flags, so frames
// cannot be reordered, truncated, replayed into another message, or reflected
// from a request into a response.
//
// Frame 0 carries the JSON metadata, frames 1..n carry the body. The FINAL
// flag marks the last frame of the message; a message without a FINAL frame
// is truncated and rejected.

export const PROTOCOL = "kibodo-link/1";
export const NONCE_LENGTH = 12;
export const TAG_LENGTH = 16;
export const FRAME_HEADER_LENGTH = 1 + 4 + NONCE_LENGTH;
export const FLAG_FINAL = 0x01;
/** Max plaintext size of the metadata frame. */
export const MAX_META_LENGTH = 16 * 1024;
/** Max plaintext size of a body frame. */
export const MAX_FRAME_LENGTH = 64 * 1024;

export type Direction = "req" | "res";

/** The request attributes authenticated with every frame. */
export type Binding = {
  readonly method: string;
  readonly path: string;
  readonly time: number;
  readonly id: string;
};

export class LinkError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LinkError";
  }
}

export function bindingAad(dir: Direction, binding: Binding): Buffer {
  const { method, path, time, id } = binding;
  for (const value of [method, path, id]) {
    if (/[\0\n\r]/.test(value)) {
      throw new LinkError("Invalid binding");
    }
  }
  if (!Number.isSafeInteger(time)) {
    throw new LinkError("Invalid binding");
  }
  return Buffer.from(
    `${PROTOCOL}\n${dir}\n${method.toUpperCase()}\n${path}\n${time}\n${id}\n`,
    "utf8",
  );
}

function frameAad(base: Buffer, index: number, flags: number): Buffer {
  const tail = Buffer.alloc(5);
  tail.writeUInt32BE(index, 0);
  tail.writeUInt8(flags, 4);
  return Buffer.concat([base, tail]);
}

/** Seals the frames of a single message, in order. */
export class Sealer {
  readonly #key: Buffer;
  readonly #base: Buffer;
  #index = 0;
  #done = false;

  constructor(key: Buffer, dir: Direction, binding: Binding) {
    this.#key = key;
    this.#base = bindingAad(dir, binding);
  }

  get done(): boolean {
    return this.#done;
  }

  /** Seals the metadata frame. Must be called first. */
  meta(meta: unknown, final: boolean): Buffer {
    if (this.#index !== 0) {
      throw new LinkError("Metadata must be the first frame");
    }
    const data = Buffer.from(JSON.stringify(meta), "utf8");
    if (data.length > MAX_META_LENGTH) {
      throw new LinkError("Metadata is too large");
    }
    return this.#frame(data, final);
  }

  /** Seals body data, splitting it into as many frames as needed. */
  body(data: Uint8Array, final: boolean): Buffer {
    if (this.#index === 0) {
      throw new LinkError("Metadata must be the first frame");
    }
    const frames: Buffer[] = [];
    let offset = 0;
    do {
      const end = Math.min(offset + MAX_FRAME_LENGTH, data.length);
      const last = end === data.length;
      frames.push(this.#frame(data.subarray(offset, end), final && last));
      offset = end;
    } while (offset < data.length);
    return frames.length === 1 ? frames[0] : Buffer.concat(frames);
  }

  /** Seals an empty final frame. */
  end(): Buffer {
    return this.body(Buffer.alloc(0), true);
  }

  #frame(data: Uint8Array, final: boolean): Buffer {
    if (this.#done) {
      throw new LinkError("Message is already finished");
    }
    const flags = final ? FLAG_FINAL : 0;
    const nonce = randomBytes(NONCE_LENGTH);
    const cipher = createCipheriv("aes-256-gcm", this.#key, nonce, {
      authTagLength: TAG_LENGTH,
    });
    cipher.setAAD(frameAad(this.#base, this.#index, flags));
    const ciphertext = Buffer.concat([cipher.update(data), cipher.final()]);
    const tag = cipher.getAuthTag();
    const header = Buffer.alloc(FRAME_HEADER_LENGTH);
    header.writeUInt8(flags, 0);
    header.writeUInt32BE(ciphertext.length, 1);
    nonce.copy(header, 5);
    this.#index += 1;
    this.#done = final;
    return Buffer.concat([header, ciphertext, tag]);
  }
}

/**
 * Incrementally parses and authenticates the frames of a single message.
 * Every returned plaintext is already authenticated.
 */
export class Opener {
  readonly #keys: readonly Buffer[];
  readonly #base: Buffer;
  #key: Buffer | null = null;
  #buffer: Buffer = Buffer.alloc(0);
  #index = 0;
  #done = false;
  #meta: unknown = undefined;

  constructor(keys: readonly Buffer[], dir: Direction, binding: Binding) {
    if (keys.length === 0) {
      throw new LinkError("No keys");
    }
    this.#keys = keys;
    this.#base = bindingAad(dir, binding);
  }

  /** The key that authenticated the metadata frame. */
  get key(): Buffer | null {
    return this.#key;
  }

  /** Whether the metadata frame was received. */
  get hasMeta(): boolean {
    return this.#index > 0;
  }

  get meta(): unknown {
    return this.#meta;
  }

  /** Whether the final frame was received. */
  get done(): boolean {
    return this.#done;
  }

  /** Feeds raw bytes and returns the authenticated body chunks found so far. */
  push(chunk: Uint8Array): Buffer[] {
    if (this.#done) {
      if (chunk.length > 0) {
        throw new LinkError("Trailing data");
      }
      return [];
    }
    this.#buffer =
      this.#buffer.length === 0
        ? Buffer.from(chunk)
        : Buffer.concat([this.#buffer, chunk]);
    const out: Buffer[] = [];
    while (this.#buffer.length >= FRAME_HEADER_LENGTH) {
      const flags = this.#buffer.readUInt8(0);
      const length = this.#buffer.readUInt32BE(1);
      if ((flags & ~FLAG_FINAL) !== 0) {
        throw new LinkError("Invalid frame flags");
      }
      const limit = this.#index === 0 ? MAX_META_LENGTH : MAX_FRAME_LENGTH;
      if (length > limit) {
        throw new LinkError("Frame is too large");
      }
      const total = FRAME_HEADER_LENGTH + length + TAG_LENGTH;
      if (this.#buffer.length < total) {
        break;
      }
      const frame = this.#buffer.subarray(0, total);
      this.#buffer = this.#buffer.subarray(total);
      const plaintext = this.#open(frame, flags, length);
      const final = (flags & FLAG_FINAL) !== 0;
      if (this.#index === 0) {
        try {
          this.#meta = JSON.parse(plaintext.toString("utf8"));
        } catch {
          throw new LinkError("Invalid metadata");
        }
      } else if (plaintext.length > 0) {
        out.push(plaintext);
      }
      this.#index += 1;
      if (final) {
        this.#done = true;
        if (this.#buffer.length > 0) {
          throw new LinkError("Trailing data");
        }
        break;
      }
    }
    return out;
  }

  /** Asserts that the message is complete. */
  finish(): void {
    if (!this.#done || this.#buffer.length > 0) {
      throw new LinkError("Truncated message");
    }
  }

  #open(frame: Buffer, flags: number, length: number): Buffer {
    const nonce = frame.subarray(5, FRAME_HEADER_LENGTH);
    const ciphertext = frame.subarray(
      FRAME_HEADER_LENGTH,
      FRAME_HEADER_LENGTH + length,
    );
    const tag = frame.subarray(FRAME_HEADER_LENGTH + length);
    const aad = frameAad(this.#base, this.#index, flags);
    const keys = this.#key != null ? [this.#key] : this.#keys;
    for (const key of keys) {
      try {
        const decipher = createDecipheriv("aes-256-gcm", key, nonce, {
          authTagLength: TAG_LENGTH,
        });
        decipher.setAAD(aad);
        decipher.setAuthTag(tag);
        const plaintext = Buffer.concat([
          decipher.update(ciphertext),
          decipher.final(),
        ]);
        this.#key = key;
        return plaintext;
      } catch {
        // Try the next key.
      }
    }
    throw new LinkError("Authentication failed");
  }
}

/** Seals a complete message held in memory. */
export function sealMessage(
  key: Buffer,
  dir: Direction,
  binding: Binding,
  meta: unknown,
  body: Uint8Array | null = null,
): Buffer {
  const sealer = new Sealer(key, dir, binding);
  if (body == null || body.length === 0) {
    return sealer.meta(meta, true);
  } else {
    return Buffer.concat([sealer.meta(meta, false), sealer.body(body, true)]);
  }
}

/** Opens a complete message held in memory. */
export function openMessage(
  keys: readonly Buffer[],
  dir: Direction,
  binding: Binding,
  data: Uint8Array,
): { meta: unknown; body: Buffer; key: Buffer } {
  const opener = new Opener(keys, dir, binding);
  const chunks = opener.push(data);
  opener.finish();
  return { meta: opener.meta, body: Buffer.concat(chunks), key: opener.key! };
}
