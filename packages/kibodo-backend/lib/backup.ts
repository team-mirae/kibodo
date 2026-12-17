import { backup, DatabaseSync } from "node:sqlite";
import { configFromEnv } from "./config.ts";

// Takes an online, consistent snapshot of the database while the backend runs:
//   node lib/backup.ts /var/backups/kibodo-2026-01-01.sqlite

const target = process.argv[2];
if (!target) {
  console.error("usage: backup.ts <target-file>");
  process.exit(2);
}
const { database } = configFromEnv({
  ...process.env,
  // The key is not needed to copy the database.
  KIBODO_SHARED_KEY:
    process.env.KIBODO_SHARED_KEY || Buffer.alloc(32, 1).toString("base64"),
});
const source = new DatabaseSync(database, { readOnly: true });
try {
  const pages = await backup(source, target);
  console.log(`Copied ${pages} pages from ${database} to ${target}`);
} finally {
  source.close();
}
