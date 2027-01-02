import { createHash, randomBytes } from "node:crypto";
import { type RequestMeta, type SessionUpdate } from "@keybr/kibodo-link";
import {
  type AuthenticationResponseJSON,
  generateAuthenticationOptions,
  generateRegistrationOptions,
  type RegistrationResponseJSON,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from "@simplewebauthn/server";
import { type Config } from "./config.ts";
import { type Database, type SessionRow, type UserRow } from "./db.ts";
import {
  checkHandle,
  HANDLE_MESSAGES,
  isOffensiveHandle,
  isReservedHandle,
  normalizeHandle,
  randomHandle,
} from "./handle.ts";

/** A decrypted request from the frontend. */
export type AppRequest = {
  readonly method: string;
  readonly path: string;
  readonly query: URLSearchParams;
  readonly meta: RequestMeta;
  readonly body: Buffer;
};

/** A response to be sealed and sent back to the frontend. */
export type AppResponse = {
  readonly status: number;
  readonly type?: string | null;
  readonly etag?: string | null;
  readonly body?: Buffer | null;
  /** A body that is read lazily, chunk by chunk, while being sent. */
  readonly stream?: {
    readonly length: number;
    readonly chunks: () => Iterable<Uint8Array>;
  } | null;
  session?: SessionUpdate | null;
};

/** The pending WebAuthn ceremony, stored in the session. */
type Challenge = {
  readonly kind: "register" | "login";
  readonly challenge: string;
  readonly expires: number;
  /** The account to create, for a registration by a signed-out user. */
  readonly pending?: {
    readonly webauthnUserId: string;
    /** The handle, held in `handle_reservation` until the verification. */
    readonly name: string;
    /** Whether the handle was generated rather than chosen by the user. */
    readonly random?: boolean;
  };
};

/** How long a WebAuthn challenge stays valid. */
export const CHALLENGE_TTL = 5 * 60 * 1000;
/** How long a session without a user (only holding a challenge) lives. */
const ANONYMOUS_SESSION_TTL = 10 * 60 * 1000;
/** Do not extend a session more often than this. */
const SESSION_TOUCH_INTERVAL = 3600 * 1000;
const MAX_JSON_LENGTH = 64 * 1024;
const MAX_RESULTS_LENGTH = 2 * 1024 * 1024;

class HttpError extends Error {
  readonly status: number;
  readonly extra: Readonly<Record<string, unknown>> | null;

  constructor(
    status: number,
    message: string,
    extra: Readonly<Record<string, unknown>> | null = null,
  ) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}

class Ctx {
  token: string | null = null;
  session: SessionRow | null = null;
  update: SessionUpdate | null = null;
}

type Handler = (
  req: AppRequest,
  ctx: Ctx,
) => Promise<AppResponse> | AppResponse;

export class Backend {
  readonly db: Database;
  readonly config: Config;
  readonly now: () => number;
  readonly #routes: Map<string, Handler>;

  constructor(db: Database, config: Config, now: () => number = Date.now) {
    this.db = db;
    this.config = config;
    this.now = now;
    this.#routes = new Map<string, Handler>([
      ["GET /health", () => json(200, { ok: true })],
      ["GET /session", (req, ctx) => this.getSession(req, ctx)],
      [
        "POST /webauthn/register/options",
        (req, ctx) => this.#atLeast(() => this.registerOptions(req, ctx)),
      ],
      [
        "POST /webauthn/register/verify",
        (req, ctx) => this.#atLeast(() => this.registerVerify(req, ctx)),
      ],
      ["GET /handle/suggestion", () => this.handleSuggestion()],
      ["POST /webauthn/login/options", (req, ctx) => this.loginOptions(ctx)],
      ["POST /webauthn/login/verify", (req, ctx) => this.loginVerify(req, ctx)],
      ["POST /webauthn/logout", (req, ctx) => this.logout(ctx)],
      ["DELETE /account", (req, ctx) => this.deleteAccount(ctx)],
      ["GET /sync/data", (req, ctx) => this.getResults(req, ctx)],
      ["POST /sync/data", (req, ctx) => this.postResults(req, ctx)],
      ["DELETE /sync/data", (req, ctx) => this.deleteResults(ctx)],
      ["GET /sync/settings", (req, ctx) => this.getSettings(ctx)],
      ["PUT /sync/settings", (req, ctx) => this.putSettings(req, ctx)],
      ["DELETE /sync/settings", (req, ctx) => this.deleteSettings(ctx)],
      ["POST /visit", () => this.countVisit()],
    ]);
  }

  async handle(req: AppRequest): Promise<AppResponse> {
    const ctx = new Ctx();
    let response: AppResponse;
    try {
      this.#loadSession(req.meta, ctx);
      const handler = this.#routes.get(`${req.method} ${req.path}`);
      if (handler == null) {
        throw new HttpError(404, "Not found");
      }
      response = await handler(req, ctx);
    } catch (err) {
      if (err instanceof HttpError) {
        response = json(err.status, { error: err.message, ...err.extra });
      } else {
        throw err;
      }
    }
    response.session ??= ctx.update;
    return response;
  }

  /** Deletes expired sessions. */
  cleanup(): number {
    const now = this.now();
    this.db.deleteExpiredHandleReservations(now);
    return this.db.deleteExpiredSessions(now);
  }

  // Sessions.

  #loadSession(meta: RequestMeta, ctx: Ctx): void {
    const token = meta.session;
    if (token == null || token === "") {
      return;
    }
    const now = this.now();
    const session = /^[A-Za-z0-9_-]{43}$/.test(token)
      ? this.db.findSession(hashToken(token), now)
      : null;
    if (session == null) {
      // A stale cookie, tell the frontend to drop it.
      ctx.update = { clear: true };
      return;
    }
    ctx.token = token;
    ctx.session = session;
    if (session.userId != null) {
      const maxAge = this.config.sessionMaxAge * 1000;
      if (session.expiresAt - now < maxAge - SESSION_TOUCH_INTERVAL) {
        this.db.touchSession(session.tokenHash, now + maxAge);
        ctx.update = { set: token, maxAge: this.config.sessionMaxAge };
      }
    }
  }

  #newSession(ctx: Ctx, userId: number | null, challenge: string | null): void {
    if (ctx.session != null) {
      this.db.deleteSession(ctx.session.tokenHash);
    }
    const now = this.now();
    const token = randomBytes(32).toString("base64url");
    const ttl =
      userId != null ? this.config.sessionMaxAge * 1000 : ANONYMOUS_SESSION_TTL;
    const session: SessionRow = {
      tokenHash: hashToken(token),
      userId,
      challenge,
      createdAt: now,
      expiresAt: now + ttl,
    };
    this.db.insertSession(session);
    ctx.token = token;
    ctx.session = session;
    ctx.update = { set: token, maxAge: Math.floor(ttl / 1000) };
  }

  #currentUser(ctx: Ctx): UserRow | null {
    const userId = ctx.session?.userId ?? null;
    return userId != null ? this.db.findUser(userId) : null;
  }

  #requireUser(ctx: Ctx): UserRow {
    const user = this.#currentUser(ctx);
    if (user == null) {
      throw new HttpError(403, "Forbidden");
    }
    return user;
  }

  #storeChallenge(ctx: Ctx, challenge: Challenge): void {
    const value = JSON.stringify(challenge);
    if (ctx.session != null) {
      this.db.updateSessionChallenge(ctx.session.tokenHash, value);
    } else {
      this.#newSession(ctx, null, value);
    }
  }

  #takeChallenge(ctx: Ctx, kind: Challenge["kind"]): Challenge {
    const value =
      ctx.session != null
        ? this.db.takeSessionChallenge(ctx.session.tokenHash)
        : null;
    if (value == null) {
      throw new HttpError(400, "No pending challenge");
    }
    const challenge = JSON.parse(value) as Challenge;
    if (challenge.kind !== kind) {
      throw new HttpError(400, "No pending challenge");
    }
    if (challenge.expires <= this.now()) {
      throw new HttpError(400, "Challenge expired");
    }
    return challenge;
  }

  /**
   * Runs a handler that can reveal whether a handle is available, and
   * answers no sooner than `handleCheckMinMs`, successful or not.
   */
  async #atLeast(handler: () => AppResponse | Promise<AppResponse>) {
    const started = performance.now();
    try {
      return await handler();
    } finally {
      const left = this.config.handleCheckMinMs - (performance.now() - started);
      if (left > 0) {
        await new Promise((resolve) => setTimeout(resolve, left));
      }
    }
  }

  // Handlers.

  getSession(req: AppRequest, ctx: Ctx): AppResponse {
    const user = this.#currentUser(ctx);
    const body: Record<string, unknown> = {
      user:
        user != null
          ? {
              id: user.publicId,
              name: user.name,
              createdAt: new Date(user.createdAt).toISOString(),
            }
          : null,
    };
    if (req.query.get("settings") === "1") {
      const settings = user != null ? this.db.getSettings(user.id) : null;
      body.settings = settings != null ? JSON.parse(settings) : null;
    }
    return json(200, body);
  }

  /** Whether a handle cannot be given to a new account. */
  #isHandleUnavailable(handle: string, now: number): boolean {
    return (
      isReservedHandle(handle) ||
      isOffensiveHandle(handle) ||
      this.db.isHandleTaken(handle, now)
    );
  }

  /** Releases the handle held by the session's previous pending registration. */
  #releasePendingHandle(ctx: Ctx): void {
    const value = ctx.session?.challenge ?? null;
    if (value != null) {
      const { pending } = JSON.parse(value) as Challenge;
      if (pending != null) {
        this.db.releaseHandle(pending.name, pending.webauthnUserId);
      }
    }
  }

  handleSuggestion(): AppResponse {
    const now = this.now();
    const handle = randomHandle((handle) =>
      this.#isHandleUnavailable(handle, now),
    );
    return json(200, { handle });
  }

  async registerOptions(req: AppRequest, ctx: Ctx): Promise<AppResponse> {
    const { rpId, rpName } = this.config;
    const user = this.#currentUser(ctx);
    let webauthnUserId: string;
    let name: string;
    let pending: Challenge["pending"];
    let excludeCredentials: { id: string; transports?: any[] }[] = [];
    if (user != null) {
      webauthnUserId = user.webauthnUserId;
      name = user.name;
      excludeCredentials = this.db
        .listCredentials(user.id)
        .map(({ id, transports }) => ({
          id,
          transports: transports ?? undefined,
        }));
    } else {
      const requested = parseHandleRequest(req.body);
      const now = this.now();
      const id = randomBytes(32).toString("base64url");
      // Hold the handle now, so that a concurrent registration cannot take
      // it before this one is verified.
      name = this.db.transaction(() => {
        this.db.deleteExpiredHandleReservations(now);
        this.#releasePendingHandle(ctx);
        let handle: string;
        if (requested != null) {
          if (
            isReservedHandle(requested) ||
            this.db.isHandleTaken(requested, now)
          ) {
            throw new HttpError(409, "handle-taken");
          }
          handle = requested;
        } else {
          handle = randomHandle((handle) =>
            this.#isHandleUnavailable(handle, now),
          );
        }
        this.db.reserveHandle(handle, id, now + CHALLENGE_TTL);
        return handle;
      });
      webauthnUserId = id;
      pending = { webauthnUserId, name, random: requested == null };
    }
    const options = await generateRegistrationOptions({
      rpName,
      rpID: rpId,
      userName: name,
      userDisplayName: name,
      userID: Buffer.from(webauthnUserId, "base64url"),
      attestationType: "none",
      excludeCredentials,
      authenticatorSelection: {
        residentKey: "preferred",
        userVerification: "preferred",
      },
      timeout: CHALLENGE_TTL,
    });
    this.#storeChallenge(ctx, {
      kind: "register",
      challenge: options.challenge,
      expires: this.now() + CHALLENGE_TTL,
      pending,
    });
    return json(200, options);
  }

  async registerVerify(req: AppRequest, ctx: Ctx): Promise<AppResponse> {
    const response = parseCredentialJson(req.body) as RegistrationResponseJSON;
    const challenge = this.#takeChallenge(ctx, "register");
    let info;
    try {
      const result = await verifyRegistrationResponse({
        response,
        expectedChallenge: challenge.challenge,
        expectedOrigin: this.config.origin,
        expectedRPID: this.config.rpId,
        requireUserVerification: false,
      });
      if (!result.verified) {
        throw new Error("Not verified");
      }
      info = result.registrationInfo;
    } catch (err: any) {
      throw new HttpError(400, `Registration failed: ${err.message}`);
    }
    const { credential, credentialDeviceType, credentialBackedUp } = info;
    if (this.db.findCredential(credential.id) != null) {
      throw new HttpError(400, "Credential is already registered");
    }
    const now = this.now();
    const signedIn = this.#currentUser(ctx);
    if (signedIn == null && challenge.pending == null) {
      // The user was deleted between the options and the verification.
      throw new HttpError(400, "No pending challenge");
    }
    const user = this.db.transaction(() => {
      const user = signedIn ?? this.#createUser(challenge.pending!, now);
      this.db.insertCredential({
        id: credential.id,
        userId: user.id,
        publicKey: credential.publicKey,
        counter: credential.counter,
        transports: credential.transports ?? null,
        deviceType: credentialDeviceType,
        backedUp: credentialBackedUp,
        createdAt: now,
        lastUsedAt: now,
      });
      if (signedIn == null) {
        // Never upgrade the pre-login session in place (session fixation).
        this.#newSession(ctx, user.id, null);
      }
      return user;
    });
    return json(200, { user: { id: user.publicId, name: user.name } });
  }

  /** Creates the pending account, re-checking that its handle is free. */
  #createUser(
    pending: NonNullable<Challenge["pending"]>,
    now: number,
  ): UserRow {
    const { webauthnUserId } = pending;
    this.db.releaseHandle(pending.name, webauthnUserId);
    let name = pending.name;
    if (this.db.isHandleTaken(name, now)) {
      if (!pending.random) {
        throw new HttpError(409, "handle-taken");
      }
      name = randomHandle((handle) => this.#isHandleUnavailable(handle, now));
    }
    try {
      return this.db.insertUser({
        publicId: randomBytes(9).toString("base64url"),
        webauthnUserId,
        name,
        createdAt: now,
      });
    } catch (err: any) {
      if (
        String(err?.message).includes(
          "UNIQUE constraint failed: index 'user_handle'",
        )
      ) {
        throw new HttpError(409, "handle-taken");
      }
      throw err;
    }
  }

  async loginOptions(ctx: Ctx): Promise<AppResponse> {
    const options = await generateAuthenticationOptions({
      rpID: this.config.rpId,
      allowCredentials: [],
      userVerification: "preferred",
      timeout: CHALLENGE_TTL,
    });
    this.#storeChallenge(ctx, {
      kind: "login",
      challenge: options.challenge,
      expires: this.now() + CHALLENGE_TTL,
    });
    return json(200, options);
  }

  async loginVerify(req: AppRequest, ctx: Ctx): Promise<AppResponse> {
    const response = parseCredentialJson(
      req.body,
    ) as AuthenticationResponseJSON;
    const challenge = this.#takeChallenge(ctx, "login");
    const credential = this.db.findCredential(response.id);
    if (credential == null) {
      throw new HttpError(400, "Unknown credential");
    }
    const user = this.db.findUser(credential.userId);
    if (user == null) {
      throw new HttpError(400, "Unknown credential");
    }
    const userHandle = response.response?.userHandle;
    if (userHandle != null && userHandle !== user.webauthnUserId) {
      throw new HttpError(400, "Credential does not belong to this user");
    }
    let info;
    try {
      const result = await verifyAuthenticationResponse({
        response,
        expectedChallenge: challenge.challenge,
        expectedOrigin: this.config.origin,
        expectedRPID: this.config.rpId,
        credential: {
          id: credential.id,
          publicKey: new Uint8Array(credential.publicKey),
          counter: credential.counter,
          transports: (credential.transports ?? undefined) as any,
        },
        requireUserVerification: false,
      });
      if (!result.verified) {
        throw new Error("Not verified");
      }
      info = result.authenticationInfo;
    } catch (err: any) {
      throw new HttpError(400, `Authentication failed: ${err.message}`);
    }
    const now = this.now();
    this.db.transaction(() => {
      this.db.updateCredentialUse(
        credential.id,
        info.newCounter,
        info.credentialBackedUp,
        now,
      );
      this.#newSession(ctx, user.id, null);
    });
    return json(200, { user: { id: user.publicId, name: user.name } });
  }

  logout(ctx: Ctx): AppResponse {
    if (ctx.session != null) {
      this.db.deleteSession(ctx.session.tokenHash);
    }
    ctx.update = { clear: true };
    return json(200, {});
  }

  deleteAccount(ctx: Ctx): AppResponse {
    const user = this.#requireUser(ctx);
    // Cascades to credentials, sessions, settings and results.
    this.db.deleteUser(user.id);
    ctx.update = { clear: true };
    return json(200, {});
  }

  getResults(req: AppRequest, ctx: Ctx): AppResponse {
    const user = this.#requireUser(ctx);
    const stats = this.db.resultStats(user.id);
    const etag = createHash("sha256")
      .update(`${user.publicId}:${stats.count}:${stats.lastId}:${stats.length}`)
      .digest("base64url")
      .substring(0, 27);
    if (matchesEtag(req.meta.ifNoneMatch, etag)) {
      return { status: 304, etag };
    }
    const { db } = this;
    const ids = db.resultChunkIds(user.id, stats.lastId);
    return {
      status: 200,
      type: "application/octet-stream",
      etag,
      stream: {
        length: stats.length,
        *chunks() {
          for (const id of ids) {
            const chunk = db.resultChunk(user.id, id);
            if (chunk == null) {
              // Deleted while streaming; the length no longer matches.
              throw new Error("Results changed while streaming");
            }
            yield chunk;
          }
        },
      },
    };
  }

  postResults(req: AppRequest, ctx: Ctx): AppResponse {
    const user = this.#requireUser(ctx);
    if (req.body.length > MAX_RESULTS_LENGTH) {
      throw new HttpError(413, "Too large");
    }
    if (req.body.length > 0) {
      const { length } = this.db.resultStats(user.id);
      if (length + req.body.length > this.config.maxUserData) {
        throw new HttpError(413, "Storage quota exceeded");
      }
      this.db.appendResults(user.id, req.body, this.now());
    }
    return { status: 204 };
  }

  deleteResults(ctx: Ctx): AppResponse {
    const user = this.#requireUser(ctx);
    this.db.deleteResults(user.id);
    return { status: 204 };
  }

  getSettings(ctx: Ctx): AppResponse {
    const user = this.#requireUser(ctx);
    const settings = this.db.getSettings(user.id);
    return {
      status: 200,
      type: "application/json",
      body: Buffer.from(settings ?? "{}", "utf8"),
    };
  }

  putSettings(req: AppRequest, ctx: Ctx): AppResponse {
    const user = this.#requireUser(ctx);
    const value = parseJson(req.body);
    if (value == null || typeof value !== "object" || Array.isArray(value)) {
      throw new HttpError(400, "Invalid settings");
    }
    this.db.putSettings(user.id, JSON.stringify(value), this.now());
    return { status: 204 };
  }

  deleteSettings(ctx: Ctx): AppResponse {
    const user = this.#requireUser(ctx);
    this.db.deleteSettings(user.id);
    return { status: 204 };
  }

  /**
   * Counts a page visit of someone who opted out of analytics. Takes neither
   * the request nor the session, so that nothing else can be recorded.
   */
  countVisit(): AppResponse {
    this.db.countPageVisit(this.now());
    return { status: 204 };
  }
}

export function hashToken(token: string): Buffer {
  return createHash("sha256").update(token, "utf8").digest();
}

function json(status: number, value: unknown): AppResponse {
  return {
    status,
    type: "application/json",
    body: Buffer.from(JSON.stringify(value), "utf8"),
  };
}

function parseJson(body: Buffer): unknown {
  if (body.length > MAX_JSON_LENGTH) {
    throw new HttpError(413, "Too large");
  }
  try {
    return JSON.parse(body.toString("utf8"));
  } catch {
    throw new HttpError(400, "Invalid JSON");
  }
}

/**
 * Reads the optional handle of a new account, null for a random one. Throws
 * if the handle is not valid.
 */
function parseHandleRequest(body: Buffer): string | null {
  if (body.length === 0) {
    return null;
  }
  const value = parseJson(body) as Record<string, unknown> | null;
  if (value == null || typeof value !== "object" || Array.isArray(value)) {
    throw new HttpError(400, "Invalid JSON");
  }
  if (value.handle == null) {
    return null;
  }
  if (typeof value.handle !== "string") {
    throw new HttpError(400, "invalid-handle", {
      message: "The handle must be a string.",
    });
  }
  const handle = normalizeHandle(value.handle);
  if (handle.length === 0) {
    return null;
  }
  const problem = checkHandle(handle);
  if (problem != null) {
    throw new HttpError(400, "invalid-handle", {
      message: HANDLE_MESSAGES[problem],
    });
  }
  if (isOffensiveHandle(handle)) {
    throw new HttpError(400, "invalid-handle", {
      message: "That handle is not allowed.",
    });
  }
  return handle;
}

function parseCredentialJson(body: Buffer): unknown {
  const value = parseJson(body) as Record<string, unknown> | null;
  if (
    value == null ||
    typeof value !== "object" ||
    typeof value.id !== "string" ||
    value.id.length === 0 ||
    value.id.length > 1024 ||
    value.response == null ||
    typeof value.response !== "object"
  ) {
    throw new HttpError(400, "Invalid credential");
  }
  return value;
}

function matchesEtag(header: string | null | undefined, etag: string): boolean {
  if (header == null) {
    return false;
  }
  return header
    .split(",")
    .map((item) => item.trim().replace(/^W\//, "").replace(/^"|"$/g, ""))
    .some((item) => item === etag || item === "*");
}
