import {
  type CreationOptionsJSON,
  type RequestOptionsJSON,
  startAuthentication,
  startRegistration,
} from "./webauthn.ts";

export type Account = {
  readonly id: string;
  readonly name: string;
};

/** An error response from the account API. */
export class ApiError extends Error {
  readonly status: number;
  /** The machine-readable error, e.g. `handle-taken`. */
  readonly code: string | null;

  constructor(status: number, code: string | null, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

async function call<T>(
  method: "GET" | "POST" | "DELETE",
  url: string,
  body?: unknown,
): Promise<T> {
  const response = await fetch(url, {
    method,
    credentials: "same-origin",
    headers:
      body !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const json = (await response.json().catch(() => null)) as any;
  if (!response.ok) {
    const code = typeof json?.error === "string" ? json.error : null;
    const message =
      typeof json?.message === "string"
        ? json.message
        : (code ?? `Request failed (${response.status})`);
    throw new ApiError(response.status, code, message);
  }
  return json as T;
}

export async function whoami(): Promise<Account | null> {
  try {
    const { user } = await call<{ user: Account | null }>("GET", "/_/whoami");
    return user ?? null;
  } catch {
    return null;
  }
}

export async function loadRemoteSettings(): Promise<unknown | null> {
  try {
    return await call<unknown>("GET", "/_/sync/settings");
  } catch {
    return null;
  }
}

/** A random free handle to suggest, or null if the server is unreachable. */
export async function suggestHandle(): Promise<string | null> {
  try {
    const { handle } = await call<{ handle: string }>(
      "GET",
      "/_/webauthn/handle-suggestion",
    );
    return typeof handle === "string" ? handle : null;
  } catch {
    return null;
  }
}

/**
 * Creates an account protected by a new passkey or security key. With an
 * empty handle the server picks a random one.
 */
export async function register(handle = ""): Promise<Account> {
  const options = await call<CreationOptionsJSON>(
    "POST",
    "/_/webauthn/register/options",
    handle !== "" ? { handle } : {},
  );
  const response = await startRegistration(options);
  const { user } = await call<{ user: Account }>(
    "POST",
    "/_/webauthn/register/verify",
    response,
  );
  return user;
}

/**
 * Signs in with an existing passkey or security key. The hint tells the
 * browser which kind of authenticator to offer first.
 */
export async function signIn(
  hint: "client-device" | "security-key" | null = null,
): Promise<Account> {
  const options = await call<RequestOptionsJSON>(
    "POST",
    "/_/webauthn/login/options",
    {},
  );
  const response = await startAuthentication(
    hint != null ? { ...options, hints: [hint] } : options,
  );
  const { user } = await call<{ user: Account }>(
    "POST",
    "/_/webauthn/login/verify",
    response,
  );
  return user;
}

export async function signOut(): Promise<void> {
  await call<unknown>("POST", "/_/webauthn/logout", {});
}

export async function deleteAccount(): Promise<void> {
  await call<unknown>("DELETE", "/_/account", {});
}
