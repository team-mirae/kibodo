import { randomBytes } from "node:crypto";
import { type Binding, LinkError } from "./envelope.ts";

/** Marks a sealed request or response. The value is the protocol version. */
export const HEADER_LINK = "x-kibodo-link";
/** The sender's clock, Unix time in milliseconds. */
export const HEADER_TIME = "x-kibodo-time";
/** A random, single-use request id. */
export const HEADER_ID = "x-kibodo-id";
export const LINK_VERSION = "1";
export const CONTENT_TYPE = "application/x-kibodo-link";

/** Metadata of a request sent by the frontend. */
export type RequestMeta = {
  /** The opaque session token from the browser cookie, if any. */
  readonly session: string | null;
  /** The browser's `If-None-Match` header, if any. */
  readonly ifNoneMatch?: string | null;
};

/** How the frontend should update the browser's session cookie. */
export type SessionUpdate =
  { readonly set: string; readonly maxAge: number } | { readonly clear: true };

/** Metadata of a response sent by the backend. */
export type ResponseMeta = {
  readonly status: number;
  /** The MIME type of the body. */
  readonly type?: string | null;
  /** The total body length, if known in advance. */
  readonly length?: number | null;
  readonly etag?: string | null;
  readonly session?: SessionUpdate | null;
};

export function newRequestId(): string {
  return randomBytes(16).toString("base64url");
}

export function isRequestId(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9_-]{22}$/.test(value);
}

/** Reconstructs the binding of an incoming request from its HTTP attributes. */
export function bindingOf(
  method: string | undefined,
  path: string | undefined,
  headers: Record<string, string | string[] | undefined>,
): Binding {
  const link = headers[HEADER_LINK];
  const time = headers[HEADER_TIME];
  const id = headers[HEADER_ID];
  if (
    link !== LINK_VERSION ||
    typeof time !== "string" ||
    !/^\d{1,16}$/.test(time) ||
    !isRequestId(id) ||
    typeof method !== "string" ||
    typeof path !== "string" ||
    !path.startsWith("/")
  ) {
    throw new LinkError("Not a sealed request");
  }
  return { method, path, time: Number(time), id };
}

export function isRequestMeta(value: unknown): value is RequestMeta {
  if (value == null || typeof value !== "object") {
    return false;
  }
  const { session, ifNoneMatch } = value as Record<string, unknown>;
  return (
    (session == null || typeof session === "string") &&
    (ifNoneMatch == null || typeof ifNoneMatch === "string")
  );
}

export function isResponseMeta(value: unknown): value is ResponseMeta {
  if (value == null || typeof value !== "object") {
    return false;
  }
  const { status, type, length, etag, session } = value as Record<
    string,
    unknown
  >;
  return (
    typeof status === "number" &&
    Number.isInteger(status) &&
    status >= 100 &&
    status <= 599 &&
    (type == null || typeof type === "string") &&
    (length == null || (Number.isSafeInteger(length) && Number(length) >= 0)) &&
    (etag == null || typeof etag === "string") &&
    (session == null || isSessionUpdate(session))
  );
}

function isSessionUpdate(value: unknown): value is SessionUpdate {
  if (value == null || typeof value !== "object") {
    return false;
  }
  const { set, maxAge, clear } = value as Record<string, unknown>;
  if (clear === true) {
    return set === undefined;
  }
  return (
    typeof set === "string" &&
    /^[A-Za-z0-9_-]{16,128}$/.test(set) &&
    typeof maxAge === "number" &&
    Number.isSafeInteger(maxAge) &&
    maxAge > 0
  );
}
