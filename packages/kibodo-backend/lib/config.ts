import { homedir } from "node:os";
import { resolve } from "node:path";
import { type KeyRing, keyRingFromEnv } from "@keybr/kibodo-link";

export type Config = {
  readonly keys: KeyRing;
  /** The sqlite database file, or `:memory:`. */
  readonly database: string;
  readonly host: string;
  readonly port: number;
  /** The public origin of the frontend, e.g. `https://kibodo.example`. */
  readonly origin: string;
  /** The WebAuthn relying party id, the hostname of the frontend origin by default. */
  readonly rpId: string;
  readonly rpName: string;
  /** Session lifetime in seconds, extended on use. */
  readonly sessionMaxAge: number;
  /** Max stored typing results per user, in bytes. */
  readonly maxUserData: number;
  /**
   * The least time, in milliseconds, that a request which may reveal whether
   * a handle is available takes, whatever the outcome, so that response times
   * do not tell taken, reserved and free handles apart.
   */
  readonly handleCheckMinMs: number;
};

export function configFromEnv(env: NodeJS.ProcessEnv = process.env): Config {
  const origin = new URL(env.KIBODO_ORIGIN || "http://localhost:3000").origin;
  return {
    keys: keyRingFromEnv(env),
    database: databasePath(
      env.KIBODO_DATABASE || "/var/lib/kibodo/kibodo.sqlite",
    ),
    host: env.KIBODO_HOST || "127.0.0.1",
    port: intOf(env.KIBODO_PORT, 3001, "KIBODO_PORT"),
    origin,
    rpId: env.KIBODO_RP_ID || new URL(origin).hostname,
    rpName: "kibodo",
    sessionMaxAge: intOf(
      env.KIBODO_SESSION_MAX_AGE,
      14 * 24 * 3600,
      "KIBODO_SESSION_MAX_AGE",
    ),
    maxUserData: intOf(
      env.KIBODO_MAX_USER_DATA,
      64 * 1024 * 1024,
      "KIBODO_MAX_USER_DATA",
    ),
    handleCheckMinMs: intOf(
      env.KIBODO_HANDLE_CHECK_MIN_MS,
      400,
      "KIBODO_HANDLE_CHECK_MIN_MS",
    ),
  };
}

function databasePath(value: string): string {
  if (value === ":memory:") {
    return value;
  }
  if (value === "~" || value.startsWith("~/")) {
    return resolve(homedir(), value.substring(2));
  }
  return resolve(value);
}

function intOf(value: string | undefined, def: number, name: string): number {
  if (value == null || value === "") {
    return def;
  }
  const n = Number(value);
  if (!Number.isSafeInteger(n) || n <= 0) {
    throw new TypeError(`${name} must be a positive integer`);
  }
  return n;
}
