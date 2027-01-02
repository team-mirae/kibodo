import { Readable } from "node:stream";
import { controller, http } from "@fastr/controller";
// Not a type import: handler arguments are injected by their runtime type.
import { Context } from "@fastr/core";
import { inject, injectable } from "@fastr/invert";
import { type RouterState } from "@fastr/middleware-router";
import {
  BackendError,
  LinkClient,
  type LinkResponse,
  type SessionUpdate,
} from "@keybr/kibodo-link";
import { Logger } from "@keybr/logger";
import { fileChunk, fileHeader, parseMessage } from "@keybr/result-io";

/** Max size of a JSON request body (WebAuthn responses, settings). */
export const MAX_JSON_BODY = 64 * 1024;
/** Max size of an uploaded results message. */
export const MAX_RESULTS_BODY = 1024 * 1024;

type Body = { readonly bytes: Buffer } | { readonly error: Response };
type Response = { readonly status: number; readonly error: string };

/**
 * Proxies the browser-facing account API to the backend over the sealed
 * `kibodo-link` channel. The server itself stores nothing: the session token
 * lives in an HTTP-only cookie, is forwarded inside the sealed envelope, and
 * the cookie is set or cleared as the backend says.
 */
@injectable()
@controller()
export class Controller {
  readonly #origin: string;
  readonly #secure: boolean;

  constructor(
    @inject(LinkClient) readonly client: LinkClient,
    @inject("canonicalUrl") readonly canonicalUrl: string,
    @inject("sessionCookie") readonly sessionCookie: string,
  ) {
    const url = new URL(canonicalUrl);
    this.#origin = url.origin;
    this.#secure = url.protocol === "https:";
  }

  @http.POST("/_/webauthn/register/options")
  async registerOptions(ctx: Context<RouterState>) {
    await this.#forwardJson(ctx, "POST", "/webauthn/register/options");
  }

  @http.POST("/_/webauthn/register/verify")
  async registerVerify(ctx: Context<RouterState>) {
    await this.#forwardJson(ctx, "POST", "/webauthn/register/verify");
  }

  /** A random free handle for the sign-up form, different every time. */
  @http.GET("/_/webauthn/handle-suggestion")
  async handleSuggestion(ctx: Context<RouterState>) {
    if (!this.#checkOrigin(ctx)) {
      return;
    }
    await this.#forward(ctx, "GET", "/handle/suggestion", null);
    ctx.response.headers.set("Cache-Control", "no-store");
  }

  @http.POST("/_/webauthn/login/options")
  async loginOptions(ctx: Context<RouterState>) {
    await this.#forwardJson(ctx, "POST", "/webauthn/login/options");
  }

  @http.POST("/_/webauthn/login/verify")
  async loginVerify(ctx: Context<RouterState>) {
    await this.#forwardJson(ctx, "POST", "/webauthn/login/verify");
  }

  @http.POST("/_/webauthn/logout")
  async logout(ctx: Context<RouterState>) {
    await this.#forwardJson(ctx, "POST", "/webauthn/logout");
  }

  @http.GET("/_/whoami")
  async whoami(ctx: Context<RouterState>) {
    await this.#forward(ctx, "GET", "/session", null);
  }

  @http.DELETE("/_/account")
  async deleteAccount(ctx: Context<RouterState>) {
    await this.#forwardJson(ctx, "DELETE", "/account");
  }

  @http.GET("/_/sync/settings")
  async getSettings(ctx: Context<RouterState>) {
    await this.#forward(ctx, "GET", "/sync/settings", null);
  }

  @http.PUT("/_/sync/settings")
  async putSettings(ctx: Context<RouterState>) {
    await this.#forwardJson(ctx, "PUT", "/sync/settings");
  }

  @http.DELETE("/_/sync/settings")
  async deleteSettings(ctx: Context<RouterState>) {
    await this.#forwardJson(ctx, "DELETE", "/sync/settings");
  }

  /**
   * Counts a page visit of someone who opted out of analytics. Nothing about
   * the request is forwarded: no session, no query, no body.
   */
  @http.POST("/_/visit")
  async visit(ctx: Context<RouterState>) {
    if (!this.#checkOrigin(ctx)) {
      return;
    }
    ctx.request.req.resume();
    try {
      const res = await this.client.request(
        "POST",
        "/visit",
        { session: null },
        null,
      );
      drain(res);
      ctx.response.status = res.meta.status;
      ctx.response.body = null;
    } catch (err) {
      Logger.error(err as Error, "Backend request failed");
      sendError(ctx, { status: 502, error: "Backend unavailable" });
    }
    ctx.response.headers.set("Cache-Control", "no-store");
  }

  @http.GET("/_/sync/data")
  async getData(ctx: Context<RouterState>) {
    await this.#forward(ctx, "GET", "/sync/data", null, (ctx, res) => {
      // The backend keeps headerless chunks, the browser expects a file.
      const { length } = res.meta;
      if (length == null || length === 0) {
        drain(res);
        ctx.response.body = Buffer.alloc(0);
      } else {
        const header = fileHeader();
        ctx.response.length = header.length + length;
        ctx.response.body = Readable.from(prepend(header, res.body));
      }
      ctx.state.compress = false;
      ctx.response.headers.set(
        "Content-Disposition",
        'attachment; filename="stats.data"',
      );
      ctx.response.type = "application/octet-stream";
    });
  }

  @http.POST("/_/sync/data")
  async postData(ctx: Context<RouterState>) {
    if (!this.#checkOrigin(ctx)) {
      return;
    }
    const body = await readBody(ctx, MAX_RESULTS_BODY);
    if ("error" in body) {
      sendError(ctx, body.error);
      return;
    }
    // Validate here, the backend stores opaque file chunks.
    let chunk: Uint8Array;
    try {
      const results = [];
      for (const result of parseMessage(body.bytes)) {
        if (result.validate()) {
          results.push(result);
        }
      }
      chunk = results.length > 0 ? fileChunk(results) : new Uint8Array(0);
    } catch {
      sendError(ctx, { status: 400, error: "Invalid results" });
      return;
    }
    await this.#forward(ctx, "POST", "/sync/data", chunk);
  }

  @http.DELETE("/_/sync/data")
  async deleteData(ctx: Context<RouterState>) {
    await this.#forwardJson(ctx, "DELETE", "/sync/data");
  }

  /** Forwards a state-changing request with a small, opaque body. */
  async #forwardJson(
    ctx: Context<RouterState>,
    method: string,
    path: string,
  ): Promise<void> {
    if (!this.#checkOrigin(ctx)) {
      return;
    }
    const body = await readBody(ctx, MAX_JSON_BODY);
    if ("error" in body) {
      sendError(ctx, body.error);
      return;
    }
    await this.#forward(ctx, method, path, body.bytes);
  }

  async #forward(
    ctx: Context<RouterState>,
    method: string,
    path: string,
    body: Uint8Array | null,
    render: ((ctx: Context<any>, res: LinkResponse) => void) | null = null,
  ): Promise<void> {
    const { search } = new URL(ctx.request.url, "http://localhost/");
    let res: LinkResponse;
    try {
      res = await this.client.request(
        method,
        path + search,
        {
          session: this.#readSession(ctx),
          ifNoneMatch: ctx.request.headers.get("If-None-Match") ?? null,
        },
        body,
      );
    } catch (err) {
      Logger.error(err as Error, "Backend request failed");
      sendError(ctx, { status: 502, error: "Backend unavailable" });
      return;
    }
    const { meta } = res;
    this.#updateSession(ctx, meta.session ?? null);
    ctx.response.headers.set("Cache-Control", "private, no-cache");
    ctx.response.status = meta.status;
    if (meta.etag != null) {
      ctx.response.etag = meta.etag;
    }
    if (meta.status === 204 || meta.status === 304) {
      drain(res);
      ctx.response.body = null;
      return;
    }
    if (render != null && meta.status === 200) {
      render(ctx, res);
      return;
    }
    // Small JSON bodies, buffer them so that a cut stream becomes a 502.
    try {
      const chunks: Buffer[] = [];
      for await (const chunk of res.body) {
        chunks.push(chunk);
      }
      ctx.response.body = Buffer.concat(chunks);
      ctx.response.type = meta.type ?? "application/octet-stream";
    } catch (err) {
      Logger.error(err as Error, "Backend response failed");
      ctx.response.headers.delete("ETag");
      sendError(ctx, { status: 502, error: "Backend unavailable" });
    }
  }

  #readSession(ctx: Context): string | null {
    const value = ctx.cookies.get(this.sessionCookie);
    return value != null && value.length > 0 && value.length <= 128
      ? value
      : null;
  }

  #updateSession(ctx: Context, update: SessionUpdate | null): void {
    if (update == null) {
      return;
    }
    const options = {
      path: "/",
      httpOnly: true,
      sameSite: "Lax",
      secure: this.#secure,
    } as const;
    if ("clear" in update) {
      if (ctx.cookies.get(this.sessionCookie) != null) {
        ctx.cookies.set(this.sessionCookie, null, options);
      }
    } else {
      ctx.cookies.set(this.sessionCookie, update.set, {
        ...options,
        maxAge: update.maxAge,
      });
    }
  }

  /**
   * The cookie is `SameSite=Lax`, which already keeps it off cross-site
   * POSTs. Also reject requests whose `Origin` is a different site.
   */
  #checkOrigin(ctx: Context): boolean {
    const origin = ctx.request.headers.get("Origin");
    if (origin != null && origin !== this.#origin) {
      sendError(ctx, { status: 403, error: "Forbidden" });
      return false;
    }
    return true;
  }
}

async function readBody(ctx: Context, maxLength: number): Promise<Body> {
  const { req } = ctx.request;
  const declared = ctx.request.contentLength;
  if (declared != null && declared > maxLength) {
    req.resume();
    return { error: { status: 413, error: "Too large" } };
  }
  const chunks: Buffer[] = [];
  let length = 0;
  for await (const chunk of req as AsyncIterable<Buffer>) {
    length += chunk.length;
    if (length > maxLength) {
      req.resume();
      return { error: { status: 413, error: "Too large" } };
    }
    chunks.push(chunk);
  }
  return { bytes: Buffer.concat(chunks) };
}

function sendError(ctx: Context, { status, error }: Response): void {
  ctx.response.status = status;
  ctx.response.body = Buffer.from(JSON.stringify({ error }), "utf8");
  ctx.response.type = "application/json";
}

async function* prepend(
  head: Uint8Array,
  rest: AsyncIterable<Buffer>,
): AsyncGenerator<Uint8Array> {
  yield head;
  yield* rest;
}

/** Consumes and discards a body we do not need, keeping the socket usable. */
function drain(res: LinkResponse): void {
  void (async () => {
    try {
      for await (const _ of res.body) {
        // Discard.
      }
    } catch (err) {
      if (!(err instanceof BackendError)) {
        Logger.error(err as Error, "Backend response failed");
      }
    }
  })();
}
