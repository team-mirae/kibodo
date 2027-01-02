import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync, type StatementSync } from "node:sqlite";
import {
  checkHandle,
  isOffensiveHandle,
  isReservedHandle,
  normalizeHandle,
  randomHandle,
} from "./handle.ts";

// The backend's only persistent state. A single `node:sqlite` connection in
// WAL mode, used synchronously from the single backend process. Statements
// are never held open across `await`s, so there is no cursor to invalidate.

const SCHEMA_VERSION = 3;

export const SCHEMA_1 = `
CREATE TABLE user (
  id INTEGER PRIMARY KEY,
  public_id TEXT NOT NULL UNIQUE,
  webauthn_user_id TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  created_at INTEGER NOT NULL
) STRICT;

CREATE TABLE credential (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES user (id) ON DELETE CASCADE,
  public_key BLOB NOT NULL,
  counter INTEGER NOT NULL,
  transports TEXT,
  device_type TEXT,
  backed_up INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  last_used_at INTEGER
) STRICT;
CREATE INDEX credential_user_id ON credential (user_id);

CREATE TABLE session (
  token_hash BLOB PRIMARY KEY,
  user_id INTEGER REFERENCES user (id) ON DELETE CASCADE,
  challenge TEXT,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
) STRICT;
CREATE INDEX session_user_id ON session (user_id);
CREATE INDEX session_expires_at ON session (expires_at);

CREATE TABLE settings (
  user_id INTEGER PRIMARY KEY REFERENCES user (id) ON DELETE CASCADE,
  json TEXT NOT NULL,
  updated_at INTEGER NOT NULL
) STRICT;

CREATE TABLE result_chunk (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES user (id) ON DELETE CASCADE,
  data BLOB NOT NULL,
  created_at INTEGER NOT NULL
) STRICT;
CREATE INDEX result_chunk_user_id ON result_chunk (user_id, id);
`;

// Version 2: `user.name` is the handle, unique regardless of case, and a
// handle is held for the pending registration that asked for it.
const SCHEMA_2 = `
CREATE TABLE handle_reservation (
  handle TEXT PRIMARY KEY,
  webauthn_user_id TEXT NOT NULL,
  expires_at INTEGER NOT NULL
) STRICT;
CREATE INDEX handle_reservation_expires_at ON handle_reservation (expires_at);
`;
const SCHEMA_2_INDEX = `
CREATE UNIQUE INDEX user_handle ON user (lower(name));
`;

// Version 3: how many pages were visited per UTC day by people who opted out
// of analytics. A bare number, nothing about the visit or the visitor.
const SCHEMA_3 = `
CREATE TABLE page_visit (
  day TEXT PRIMARY KEY,
  count INTEGER NOT NULL
) STRICT;
`;

export type UserRow = {
  readonly id: number;
  readonly publicId: string;
  readonly webauthnUserId: string;
  readonly name: string;
  readonly createdAt: number;
};

export type CredentialRow = {
  readonly id: string;
  readonly userId: number;
  readonly publicKey: Uint8Array;
  readonly counter: number;
  readonly transports: string[] | null;
  readonly deviceType: string | null;
  readonly backedUp: boolean;
  readonly createdAt: number;
  readonly lastUsedAt: number | null;
};

export type SessionRow = {
  readonly tokenHash: Uint8Array;
  readonly userId: number | null;
  readonly challenge: string | null;
  readonly createdAt: number;
  readonly expiresAt: number;
};

export type ResultStats = {
  readonly count: number;
  readonly lastId: number;
  readonly length: number;
};

type Row = Record<string, unknown>;

export class Database {
  readonly db: DatabaseSync;
  readonly #stmts = new Map<string, StatementSync>();

  constructor(filename: string) {
    if (filename !== ":memory:") {
      mkdirSync(dirname(filename), { recursive: true });
    }
    this.db = new DatabaseSync(filename, { enableForeignKeyConstraints: true });
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA synchronous = NORMAL;
      PRAGMA busy_timeout = 5000;
      PRAGMA cache_size = -8000;
      PRAGMA journal_size_limit = 67108864;
      PRAGMA temp_store = MEMORY;
    `);
    this.#migrate();
  }

  close(): void {
    this.#stmts.clear(); // Statements are finalized with the connection.
    if (this.db.isOpen) {
      try {
        this.db.exec("PRAGMA optimize;");
      } catch {
        // Ignore.
      }
      this.db.close();
    }
  }

  #migrate(): void {
    const { user_version } = this.db.prepare("PRAGMA user_version").get() as {
      user_version: number;
    };
    if (user_version === SCHEMA_VERSION) {
      return;
    }
    if (user_version > SCHEMA_VERSION) {
      throw new Error(
        `Database schema version ${user_version} is newer than ${SCHEMA_VERSION}`,
      );
    }
    this.transaction(() => {
      if (user_version < 1) {
        this.db.exec(SCHEMA_1);
      }
      if (user_version < 2) {
        this.db.exec(SCHEMA_2);
        this.#backfillHandles();
        this.db.exec(SCHEMA_2_INDEX);
      }
      if (user_version < 3) {
        this.db.exec(SCHEMA_3);
      }
      this.db.exec(`PRAGMA user_version = ${SCHEMA_VERSION}`);
    });
  }

  /** Gives every user a valid, unique handle, keeping valid names. */
  #backfillHandles(): void {
    const users = this.db
      .prepare("SELECT id, name FROM user ORDER BY id")
      .all() as { id: number; name: string }[];
    const used = new Set<string>();
    const update = this.db.prepare("UPDATE user SET name = ? WHERE id = ?");
    for (const { id, name } of users) {
      let handle = normalizeHandle(name);
      if (
        checkHandle(handle) != null ||
        isReservedHandle(handle) ||
        isOffensiveHandle(handle) ||
        used.has(handle)
      ) {
        handle = randomHandle((handle) => used.has(handle));
      }
      used.add(handle);
      if (handle !== name) {
        update.run(handle, id);
      }
    }
  }

  #stmt(sql: string): StatementSync {
    let stmt = this.#stmts.get(sql);
    if (stmt == null) {
      stmt = this.db.prepare(sql);
      this.#stmts.set(sql, stmt);
    }
    return stmt;
  }

  transaction<T>(fn: () => T): T {
    if (this.db.isTransaction) {
      return fn(); // Already inside an outer transaction.
    }
    this.db.exec("BEGIN IMMEDIATE");
    try {
      const result = fn();
      this.db.exec("COMMIT");
      return result;
    } catch (err) {
      if (this.db.isTransaction) {
        this.db.exec("ROLLBACK");
      }
      throw err;
    }
  }

  // Page visits.

  /** Adds one to the number of page visits on the UTC day of `now`. */
  countPageVisit(now: number): void {
    this.#stmt(
      "INSERT INTO page_visit (day, count) VALUES (?, 1) " +
        "ON CONFLICT (day) DO UPDATE SET count = count + 1",
    ).run(new Date(now).toISOString().substring(0, 10));
  }

  listPageVisits(): { day: string; count: number }[] {
    return this.#stmt("SELECT day, count FROM page_visit ORDER BY day")
      .all()
      .map((row) => ({ day: String(row.day), count: Number(row.count) }));
  }

  // Users.

  insertUser(user: Omit<UserRow, "id">): UserRow {
    const { lastInsertRowid } = this.#stmt(
      "INSERT INTO user (public_id, webauthn_user_id, name, created_at) VALUES (?, ?, ?, ?)",
    ).run(user.publicId, user.webauthnUserId, user.name, user.createdAt);
    return { ...user, id: Number(lastInsertRowid) };
  }

  findUser(id: number): UserRow | null {
    return toUser(this.#stmt("SELECT * FROM user WHERE id = ?").get(id));
  }

  deleteUser(id: number): boolean {
    return this.#stmt("DELETE FROM user WHERE id = ?").run(id).changes > 0;
  }

  // Handles.

  findUserByHandle(handle: string): UserRow | null {
    return toUser(
      this.#stmt("SELECT * FROM user WHERE lower(name) = lower(?)").get(handle),
    );
  }

  /**
   * Whether a handle belongs to a user or is held for a pending registration
   * other than the given one.
   */
  isHandleTaken(
    handle: string,
    now: number,
    webauthnUserId: string | null = null,
  ): boolean {
    if (this.findUserByHandle(handle) != null) {
      return true;
    }
    const row = this.#stmt(
      "SELECT webauthn_user_id FROM handle_reservation WHERE handle = lower(?) AND expires_at > ?",
    ).get(handle, now) as { webauthn_user_id: string } | undefined;
    return row != null && row.webauthn_user_id !== webauthnUserId;
  }

  /** Holds a handle for a pending registration until it expires. */
  reserveHandle(
    handle: string,
    webauthnUserId: string,
    expiresAt: number,
  ): void {
    this.#stmt(
      "INSERT INTO handle_reservation (handle, webauthn_user_id, expires_at) VALUES (lower(?), ?, ?) " +
        "ON CONFLICT (handle) DO UPDATE SET webauthn_user_id = excluded.webauthn_user_id, expires_at = excluded.expires_at",
    ).run(handle, webauthnUserId, expiresAt);
  }

  releaseHandle(handle: string, webauthnUserId: string): void {
    this.#stmt(
      "DELETE FROM handle_reservation WHERE handle = lower(?) AND webauthn_user_id = ?",
    ).run(handle, webauthnUserId);
  }

  deleteExpiredHandleReservations(now: number): number {
    return Number(
      this.#stmt("DELETE FROM handle_reservation WHERE expires_at <= ?").run(
        now,
      ).changes,
    );
  }

  // Credentials.

  insertCredential(credential: CredentialRow): void {
    this.#stmt(
      "INSERT INTO credential (id, user_id, public_key, counter, transports, device_type, backed_up, created_at, last_used_at) " +
        "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
    ).run(
      credential.id,
      credential.userId,
      credential.publicKey,
      credential.counter,
      credential.transports != null
        ? JSON.stringify(credential.transports)
        : null,
      credential.deviceType,
      credential.backedUp ? 1 : 0,
      credential.createdAt,
      credential.lastUsedAt,
    );
  }

  findCredential(id: string): CredentialRow | null {
    return toCredential(
      this.#stmt("SELECT * FROM credential WHERE id = ?").get(id),
    );
  }

  listCredentials(userId: number): CredentialRow[] {
    return this.#stmt(
      "SELECT * FROM credential WHERE user_id = ? ORDER BY created_at",
    )
      .all(userId)
      .map((row) => toCredential(row)!);
  }

  updateCredentialUse(
    id: string,
    counter: number,
    backedUp: boolean,
    now: number,
  ): void {
    this.#stmt(
      "UPDATE credential SET counter = ?, backed_up = ?, last_used_at = ? WHERE id = ?",
    ).run(counter, backedUp ? 1 : 0, now, id);
  }

  // Sessions.

  insertSession(session: SessionRow): void {
    this.#stmt(
      "INSERT INTO session (token_hash, user_id, challenge, created_at, expires_at) VALUES (?, ?, ?, ?, ?)",
    ).run(
      session.tokenHash,
      session.userId,
      session.challenge,
      session.createdAt,
      session.expiresAt,
    );
  }

  findSession(tokenHash: Uint8Array, now: number): SessionRow | null {
    return toSession(
      this.#stmt(
        "SELECT * FROM session WHERE token_hash = ? AND expires_at > ?",
      ).get(tokenHash, now),
    );
  }

  updateSessionChallenge(
    tokenHash: Uint8Array,
    challenge: string | null,
  ): void {
    this.#stmt("UPDATE session SET challenge = ? WHERE token_hash = ?").run(
      challenge,
      tokenHash,
    );
  }

  /** Atomically reads and clears the pending challenge (single use). */
  takeSessionChallenge(tokenHash: Uint8Array): string | null {
    // Note that `RETURNING` would yield the updated value, which is NULL.
    return this.transaction(() => {
      const row = this.#stmt(
        "SELECT challenge FROM session WHERE token_hash = ?",
      ).get(tokenHash) as { challenge: string | null } | undefined;
      const challenge = row?.challenge ?? null;
      if (challenge != null) {
        this.#stmt(
          "UPDATE session SET challenge = NULL WHERE token_hash = ?",
        ).run(tokenHash);
      }
      return challenge;
    });
  }

  touchSession(tokenHash: Uint8Array, expiresAt: number): void {
    this.#stmt("UPDATE session SET expires_at = ? WHERE token_hash = ?").run(
      expiresAt,
      tokenHash,
    );
  }

  deleteSession(tokenHash: Uint8Array): void {
    this.#stmt("DELETE FROM session WHERE token_hash = ?").run(tokenHash);
  }

  deleteExpiredSessions(now: number): number {
    return Number(
      this.#stmt("DELETE FROM session WHERE expires_at <= ?").run(now).changes,
    );
  }

  // Settings.

  getSettings(userId: number): string | null {
    const row = this.#stmt("SELECT json FROM settings WHERE user_id = ?").get(
      userId,
    ) as { json: string } | undefined;
    return row?.json ?? null;
  }

  putSettings(userId: number, json: string, now: number): void {
    this.#stmt(
      "INSERT INTO settings (user_id, json, updated_at) VALUES (?, ?, ?) " +
        "ON CONFLICT (user_id) DO UPDATE SET json = excluded.json, updated_at = excluded.updated_at",
    ).run(userId, json, now);
  }

  deleteSettings(userId: number): void {
    this.#stmt("DELETE FROM settings WHERE user_id = ?").run(userId);
  }

  // Results.

  resultStats(userId: number): ResultStats {
    const row = this.#stmt(
      "SELECT COUNT(*) AS count, COALESCE(MAX(id), 0) AS last_id, COALESCE(SUM(LENGTH(data)), 0) AS length " +
        "FROM result_chunk WHERE user_id = ?",
    ).get(userId) as { count: number; last_id: number; length: number };
    return { count: row.count, lastId: row.last_id, length: row.length };
  }

  /** Lists chunk ids up to and including `lastId`, so a concurrent append does not change a response mid-stream. */
  resultChunkIds(userId: number, lastId: number): number[] {
    return this.#stmt(
      "SELECT id FROM result_chunk WHERE user_id = ? AND id <= ? ORDER BY id",
    )
      .all(userId, lastId)
      .map((row) => (row as { id: number }).id);
  }

  resultChunk(userId: number, id: number): Uint8Array | null {
    const row = this.#stmt(
      "SELECT data FROM result_chunk WHERE user_id = ? AND id = ?",
    ).get(userId, id) as { data: Uint8Array } | undefined;
    return row?.data ?? null;
  }

  appendResults(userId: number, data: Uint8Array, now: number): void {
    this.#stmt(
      "INSERT INTO result_chunk (user_id, data, created_at) VALUES (?, ?, ?)",
    ).run(userId, data, now);
  }

  deleteResults(userId: number): void {
    this.#stmt("DELETE FROM result_chunk WHERE user_id = ?").run(userId);
  }
}

function toUser(row: unknown): UserRow | null {
  if (row == null) {
    return null;
  }
  const r = row as Row;
  return {
    id: r.id as number,
    publicId: r.public_id as string,
    webauthnUserId: r.webauthn_user_id as string,
    name: r.name as string,
    createdAt: r.created_at as number,
  };
}

function toCredential(row: unknown): CredentialRow | null {
  if (row == null) {
    return null;
  }
  const r = row as Row;
  return {
    id: r.id as string,
    userId: r.user_id as number,
    publicKey: r.public_key as Uint8Array,
    counter: r.counter as number,
    transports:
      r.transports != null
        ? (JSON.parse(r.transports as string) as string[])
        : null,
    deviceType: (r.device_type as string | null) ?? null,
    backedUp: Boolean(r.backed_up),
    createdAt: r.created_at as number,
    lastUsedAt: (r.last_used_at as number | null) ?? null,
  };
}

function toSession(row: unknown): SessionRow | null {
  if (row == null) {
    return null;
  }
  const r = row as Row;
  return {
    tokenHash: r.token_hash as Uint8Array,
    userId: (r.user_id as number | null) ?? null,
    challenge: (r.challenge as string | null) ?? null,
    createdAt: r.created_at as number,
    expiresAt: r.expires_at as number,
  };
}
