import { generateKey, LinkClient, makeKeyRing } from "@keybr/kibodo-link";
import { type Config } from "../config.ts";
import { type RunningBackend, startBackend } from "../service.ts";

export const testOrigin = "http://localhost:3000";

export function testConfig(overrides: Partial<Config> = {}): Config {
  return {
    keys: makeKeyRing(generateKey()),
    database: ":memory:",
    host: "127.0.0.1",
    port: 0,
    origin: testOrigin,
    rpId: "localhost",
    rpName: "kibodo",
    sessionMaxAge: 14 * 24 * 3600,
    maxUserData: 1024 * 1024,
    handleCheckMinMs: 0,
    ...overrides,
  };
}

export type TestBackend = RunningBackend & {
  readonly config: Config;
  readonly client: LinkClient;
};

/** Starts an in-memory backend on an ephemeral port. */
export async function startTestBackend(
  overrides: Partial<Config> = {},
  options: { now?: () => number } = {},
): Promise<TestBackend> {
  const config = testConfig(overrides);
  const running = await startBackend(config, options);
  const client = new LinkClient({ url: running.url, keys: config.keys });
  return {
    ...running,
    config,
    client,
    async close() {
      client.close();
      await running.close();
    },
  };
}

/** Talks to the backend like the frontend does, keeping the session token like a cookie. */
export class TestSession {
  readonly client: LinkClient;
  session: string | null = null;

  constructor(client: LinkClient) {
    this.client = client;
  }

  async call(
    method: string,
    path: string,
    body: unknown = undefined,
    extra: { ifNoneMatch?: string } = {},
  ) {
    const data =
      body === undefined
        ? null
        : Buffer.isBuffer(body)
          ? body
          : Buffer.from(JSON.stringify(body));
    const { meta, body: raw } = await this.client.fetch(
      method,
      path,
      { session: this.session, ...extra },
      data,
    );
    if (meta.session != null) {
      this.session = "set" in meta.session ? meta.session.set : null;
    }
    const json =
      meta.type === "application/json" && raw.length > 0
        ? JSON.parse(raw.toString("utf8"))
        : null;
    return { status: meta.status, meta, json, body: raw };
  }
}
