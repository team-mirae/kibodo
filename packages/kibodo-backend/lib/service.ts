import { type AddressInfo } from "node:net";
import { ReplayGuard } from "@keybr/kibodo-link";
import { Backend } from "./app.ts";
import { type Config } from "./config.ts";
import { Database } from "./db.ts";
import { makeServer } from "./server.ts";

export type RunningBackend = {
  readonly backend: Backend;
  readonly db: Database;
  /** The base URL the backend listens on, e.g. `http://127.0.0.1:3001/`. */
  readonly url: string;
  close(): Promise<void>;
};

const CLEANUP_INTERVAL = 10 * 60 * 1000;

/** Opens the database and starts listening. */
export async function startBackend(
  config: Config,
  {
    log = () => {},
    now = Date.now,
  }: {
    log?: (message: string, details?: unknown) => void;
    now?: () => number;
  } = {},
): Promise<RunningBackend> {
  const db = new Database(config.database);
  const backend = new Backend(db, config, now);
  // The replay guard compares against the frontend's wall clock, so it always
  // uses the real time, even when the application clock is faked in tests.
  const guard = new ReplayGuard();
  const server = makeServer({ backend, keys: config.keys, guard, log });
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(config.port, config.host, () => {
      server.off("error", reject);
      resolve();
    });
  });
  backend.cleanup();
  const timer = setInterval(() => {
    try {
      const n = backend.cleanup();
      if (n > 0) {
        log("Deleted expired sessions", { count: n });
      }
    } catch (err) {
      log("Cleanup failed", err);
    }
  }, CLEANUP_INTERVAL);
  timer.unref();
  const { address, port } = server.address() as AddressInfo;
  const host = address.includes(":") ? `[${address}]` : address;
  return {
    backend,
    db,
    url: `http://${host}:${port}/`,
    async close() {
      clearInterval(timer);
      await new Promise<void>((resolve) => {
        server.close(() => resolve());
        server.closeIdleConnections();
      });
      db.close();
    },
  };
}
