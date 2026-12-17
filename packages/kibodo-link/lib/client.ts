import { Agent as HttpAgent, type IncomingMessage, request } from "node:http";
import { Agent as HttpsAgent, request as requestHttps } from "node:https";
import { type Binding, LinkError, Opener, sealMessage } from "./envelope.ts";
import { type KeyRing } from "./key.ts";
import {
  CONTENT_TYPE,
  HEADER_ID,
  HEADER_LINK,
  HEADER_TIME,
  isResponseMeta,
  LINK_VERSION,
  newRequestId,
  type RequestMeta,
  type ResponseMeta,
} from "./protocol.ts";

/** The backend could not be reached or did not answer with a valid sealed response. */
export class BackendError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "BackendError";
  }
}

export type LinkResponse = {
  readonly meta: ResponseMeta;
  /** Authenticated body chunks. Throws `BackendError` if the stream is cut or tampered with. */
  readonly body: AsyncIterable<Buffer>;
};

export type LinkClientOptions = {
  /** The backend base URL, e.g. `http://10.0.0.2:3001/`. */
  readonly url: string;
  readonly keys: KeyRing;
  /** Max time to wait for the response headers and metadata. */
  readonly timeoutMs?: number;
  /** Max time without any data while streaming a response body. */
  readonly idleTimeoutMs?: number;
};

export class LinkClient {
  readonly #base: URL;
  readonly #keys: KeyRing;
  readonly #timeoutMs: number;
  readonly #idleTimeoutMs: number;
  readonly #agent: HttpAgent;

  constructor({
    url,
    keys,
    timeoutMs = 10_000,
    idleTimeoutMs = 30_000,
  }: LinkClientOptions) {
    this.#base = new URL(url);
    if (this.#base.protocol !== "http:" && this.#base.protocol !== "https:") {
      throw new TypeError(`Unsupported backend URL [${url}]`);
    }
    if (this.#base.pathname !== "/" || this.#base.search || this.#base.hash) {
      // The request path is authenticated as is, so no path prefixes.
      throw new TypeError(`Backend URL must not have a path [${url}]`);
    }
    this.#keys = keys;
    this.#timeoutMs = timeoutMs;
    this.#idleTimeoutMs = idleTimeoutMs;
    const agentOptions = { keepAlive: true, maxSockets: 64, maxFreeSockets: 8 };
    this.#agent =
      this.#base.protocol === "https:"
        ? new HttpsAgent(agentOptions)
        : new HttpAgent(agentOptions);
  }

  close(): void {
    this.#agent.destroy();
  }

  /** Sends a sealed request and resolves once the response metadata is authenticated. */
  request(
    method: string,
    path: string,
    meta: RequestMeta,
    body: Uint8Array | null = null,
  ): Promise<LinkResponse> {
    const binding: Binding = {
      method: method.toUpperCase(),
      path,
      time: Date.now(),
      id: newRequestId(),
    };
    const sealed = sealMessage(this.#keys.current, "req", binding, meta, body);
    if (!path.startsWith("/")) {
      throw new TypeError(`Invalid path [${path}]`);
    }
    const url = this.#base;
    const send = url.protocol === "https:" ? requestHttps : request;
    return new Promise<LinkResponse>((resolve, reject) => {
      let settled = false;
      const fail = (err: unknown) => {
        if (!settled) {
          settled = true;
          reject(
            err instanceof BackendError
              ? err
              : new BackendError("Backend request failed", { cause: err }),
          );
        }
      };
      const req = send(
        {
          protocol: url.protocol,
          hostname: url.hostname.replace(/^\[(.*)\]$/, "$1"),
          port: url.port,
          path,
          method: binding.method,
          agent: this.#agent,
          headers: {
            "content-type": CONTENT_TYPE,
            "content-length": String(sealed.length),
            [HEADER_LINK]: LINK_VERSION,
            [HEADER_TIME]: String(binding.time),
            [HEADER_ID]: binding.id,
          },
        },
        (res) => {
          this.#readResponse(res, binding).then(
            (response) => {
              clearTimeout(timer);
              if (!settled) {
                settled = true;
                res.setTimeout(this.#idleTimeoutMs, () => {
                  res.destroy(new BackendError("Backend response timed out"));
                });
                resolve(response);
              }
            },
            (err) => {
              clearTimeout(timer);
              res.destroy();
              fail(err);
            },
          );
        },
      );
      const timer = setTimeout(() => {
        req.destroy(new BackendError("Backend request timed out"));
      }, this.#timeoutMs);
      req.on("error", (err) => {
        clearTimeout(timer);
        fail(err);
      });
      req.end(sealed);
    });
  }

  /** Sends a sealed request and buffers the whole response body. */
  async fetch(
    method: string,
    path: string,
    meta: RequestMeta,
    body: Uint8Array | null = null,
  ): Promise<{ meta: ResponseMeta; body: Buffer }> {
    const response = await this.request(method, path, meta, body);
    const chunks: Buffer[] = [];
    for await (const chunk of response.body) {
      chunks.push(chunk);
    }
    return { meta: response.meta, body: Buffer.concat(chunks) };
  }

  async #readResponse(
    res: IncomingMessage,
    binding: Binding,
  ): Promise<LinkResponse> {
    if (res.statusCode !== 200 || res.headers[HEADER_LINK] !== LINK_VERSION) {
      throw new BackendError(
        `Backend refused the request with status ${res.statusCode}`,
      );
    }
    const opener = new Opener(this.#keys.all, "res", binding);
    const iterator = res[Symbol.asyncIterator]() as AsyncIterator<Buffer>;
    const pending: Buffer[] = [];
    try {
      while (!opener.hasMeta) {
        const { done, value } = await iterator.next();
        if (done) {
          throw new LinkError("Truncated message");
        }
        pending.push(...opener.push(value));
      }
    } catch (err) {
      throw new BackendError("Invalid backend response", { cause: err });
    }
    const meta = opener.meta;
    if (!isResponseMeta(meta)) {
      throw new BackendError("Invalid backend response metadata");
    }
    async function* body(): AsyncGenerator<Buffer> {
      try {
        yield* pending;
        while (!opener.done) {
          const { done, value } = await iterator.next();
          if (done) {
            break;
          }
          for (const chunk of opener.push(value)) {
            yield chunk;
          }
        }
        // Drain the rest to detect trailing data, then check completeness.
        while (true) {
          const { done, value } = await iterator.next();
          if (done) {
            break;
          }
          opener.push(value);
        }
        opener.finish();
      } catch (err) {
        res.destroy();
        throw err instanceof BackendError
          ? err
          : new BackendError("Invalid backend response", { cause: err });
      }
    }
    return { meta, body: body() };
  }
}
