import { configFromEnv } from "./config.ts";
import { startBackend } from "./service.ts";

// The kibodo backend: a single process that owns the sqlite database and
// only speaks the sealed `kibodo-link` protocol to the frontend server.

function log(message: string, details?: unknown): void {
  const entry: Record<string, unknown> = {
    time: new Date().toISOString(),
    message,
  };
  if (details instanceof Error) {
    entry.error = details.stack ?? String(details);
  } else if (details !== undefined) {
    entry.details = details;
  }
  console.log(JSON.stringify(entry));
}

process.on("uncaughtException", (err) => {
  log("Uncaught exception", err);
  process.exit(1);
});
process.on("unhandledRejection", (reason) => {
  log("Unhandled rejection", reason);
  process.exit(1);
});

const config = configFromEnv();
const running = await startBackend(config, { log });
process.title = "kibodo-backend";
log("Listening", {
  url: running.url,
  database: config.database,
  origin: config.origin,
  rpId: config.rpId,
  keys: config.keys.all.length,
});

let stopping = false;
for (const signal of ["SIGTERM", "SIGINT"] as const) {
  process.on(signal, () => {
    if (stopping) {
      return;
    }
    stopping = true;
    log("Stopping", { signal });
    const force = setTimeout(() => process.exit(1), 10_000);
    force.unref();
    running.close().then(
      () => process.exit(0),
      (err) => {
        log("Stop failed", err);
        process.exit(1);
      },
    );
  });
}
