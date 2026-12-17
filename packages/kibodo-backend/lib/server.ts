import {
  createServer,
  type IncomingMessage,
  type Server,
  type ServerResponse,
} from "node:http";
import {
  type Binding,
  bindingOf,
  CONTENT_TYPE,
  HEADER_LINK,
  isRequestMeta,
  type KeyRing,
  LINK_VERSION,
  MAX_FRAME_LENGTH,
  Opener,
  type ReplayGuard,
  type ResponseMeta,
  Sealer,
} from "@keybr/kibodo-link";
import { type AppResponse, type Backend } from "./app.ts";

/** Max size of a sealed request body. Result uploads are capped at 1 MiB by the frontend. */
export const MAX_REQUEST_LENGTH = 2 * 1024 * 1024 + 64 * 1024;

export type ServerOptions = {
  readonly backend: Backend;
  readonly keys: KeyRing;
  readonly guard: ReplayGuard;
  readonly log?: (message: string, details?: unknown) => void;
};

/**
 * Creates the HTTP server of the backend.
 *
 * Every request must be a sealed `kibodo-link` message, anything else is
 * answered with a bare 401 and no details. Every response to an authenticated
 * request is sealed with the key that authenticated it.
 */
export function makeServer({
  backend,
  keys,
  guard,
  log = () => {},
}: ServerOptions): Server {
  const server = createServer(
    {
      requestTimeout: 30_000,
      headersTimeout: 10_000,
      keepAliveTimeout: 30_000,
      maxHeaderSize: 8 * 1024,
    },
    (req, res) => {
      handle(req, res).catch((err) => {
        log("Request failed", err);
        if (!res.headersSent) {
          refuse(res, 500);
        } else {
          res.destroy();
        }
      });
    },
  );
  server.maxHeadersCount = 32;
  server.maxRequestsPerSocket = 1000;

  async function handle(
    req: IncomingMessage,
    res: ServerResponse,
  ): Promise<void> {
    // 1. Check the cheap things before reading the body.
    let binding: Binding;
    try {
      binding = bindingOf(req.method, req.url, req.headers);
    } catch {
      return refuse(res, 401);
    }
    if (!guard.checkTime(binding.time)) {
      return refuse(res, 401);
    }
    const declared = Number(req.headers["content-length"] ?? NaN);
    if (!Number.isSafeInteger(declared) || declared > MAX_REQUEST_LENGTH) {
      return refuse(res, declared > MAX_REQUEST_LENGTH ? 413 : 401);
    }

    // 2. Authenticate and decrypt the body frame by frame.
    const opener = new Opener(keys.all, "req", binding);
    const chunks: Buffer[] = [];
    let received = 0;
    try {
      for await (const data of req as AsyncIterable<Buffer>) {
        received += data.length;
        if (received > declared) {
          throw new Error("Body exceeds Content-Length");
        }
        chunks.push(...opener.push(data));
      }
      opener.finish();
    } catch {
      return refuse(res, 401);
    }
    const meta = opener.meta;
    if (!isRequestMeta(meta)) {
      return refuse(res, 401);
    }

    // 3. Reject replays. Only authenticated ids are remembered.
    switch (guard.accept(binding.id, binding.time)) {
      case "ok":
        break;
      case "full":
        log("Replay cache is full");
        return refuse(res, 503);
      default:
        return refuse(res, 401);
    }

    // 4. Handle and seal the response with the same key.
    const url = new URL(binding.path, "http://backend/");
    const response = await backend.handle({
      method: binding.method,
      path: url.pathname,
      query: url.searchParams,
      meta,
      body: Buffer.concat(chunks),
    });
    await send(res, new Sealer(opener.key!, "res", binding), response);
  }

  return server;
}

async function send(
  res: ServerResponse,
  sealer: Sealer,
  response: AppResponse,
): Promise<void> {
  const { status, type = null, etag = null, session = null } = response;
  const length =
    response.stream != null
      ? response.stream.length
      : (response.body?.length ?? 0);
  const meta: ResponseMeta = { status, type, length, etag, session };
  res.statusCode = 200;
  res.setHeader("content-type", CONTENT_TYPE);
  res.setHeader("cache-control", "no-store");
  res.setHeader(HEADER_LINK, LINK_VERSION);
  if (response.stream != null) {
    // Stream chunk by chunk, holding at most one stored chunk in memory.
    res.write(sealer.meta(meta, false));
    for (const chunk of response.stream.chunks()) {
      for (let offset = 0; offset < chunk.length; offset += MAX_FRAME_LENGTH) {
        const end = offset + MAX_FRAME_LENGTH;
        if (!res.write(sealer.body(chunk.subarray(offset, end), false))) {
          await drain(res);
        }
      }
    }
    res.end(sealer.end());
  } else if (response.body != null && response.body.length > 0) {
    res.write(sealer.meta(meta, false));
    res.end(sealer.body(response.body, true));
  } else {
    res.end(sealer.meta(meta, true));
  }
}

function drain(res: ServerResponse): Promise<void> {
  if (res.destroyed) {
    return Promise.reject(new Error("Connection closed"));
  }
  return new Promise((resolve, reject) => {
    const cleanup = () => {
      res.off("drain", onDrain);
      res.off("close", onClose);
    };
    const onDrain = () => {
      cleanup();
      resolve();
    };
    const onClose = () => {
      cleanup();
      reject(new Error("Connection closed"));
    };
    res.on("drain", onDrain);
    res.on("close", onClose);
  });
}

function refuse(res: ServerResponse, status: number): void {
  res.writeHead(status, {
    "content-length": "0",
    "connection": "close",
  });
  res.end();
}
