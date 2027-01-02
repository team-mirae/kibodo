import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { after, test } from "node:test";
import {
  deepEqual,
  equal,
  isFalse,
  isNotNull,
  isTrue,
  match,
  throws,
} from "rich-assert";
import { Database, SCHEMA_1 } from "./db.ts";
import { checkHandle } from "./handle.ts";

const dir = mkdtempSync(join(tmpdir(), "kibodo-db-test-"));

after(() => {
  rmSync(dir, { recursive: true, force: true });
});

test("a new database is at the latest version", () => {
  const db = new Database(":memory:");
  try {
    const { user_version } = db.db.prepare("PRAGMA user_version").get() as {
      user_version: number;
    };
    equal(user_version, 3);
  } finally {
    db.close();
  }
});

test("migration to version 2 gives every user a unique handle", () => {
  const filename = join(dir, "v1.sqlite");
  const v1 = new DatabaseSync(filename);
  v1.exec(SCHEMA_1);
  v1.exec("PRAGMA user_version = 1");
  const names = [
    "kibodo user 1234",
    "kibodo user 1234",
    "kibodo user 5678",
    "Quiet-Harbor",
    "quiet-harbor",
    "admin",
    "dumb",
  ];
  const insert = v1.prepare(
    "INSERT INTO user (public_id, webauthn_user_id, name, created_at) VALUES (?, ?, ?, ?)",
  );
  names.forEach((name, i) => {
    insert.run(`p${i}`, `w${i}`, name, i);
  });
  v1.close();

  const db = new Database(filename);
  try {
    const { user_version } = db.db.prepare("PRAGMA user_version").get() as {
      user_version: number;
    };
    equal(user_version, 3);
    const rows = db.db
      .prepare("SELECT id, name FROM user ORDER BY id")
      .all() as { id: number; name: string }[];
    equal(rows.length, names.length);
    const handles = rows.map(({ name }) => name);
    equal(new Set(handles).size, handles.length);
    for (const handle of handles) {
      equal(checkHandle(handle), null, handle);
    }
    // A valid name is kept, lowercased; the rest get generated handles.
    equal(handles[3], "quiet-harbor");
    for (const i of [0, 1, 2, 4, 5, 6]) {
      match(handles[i], /^[a-z]+-[a-z]+(-\d{2,3})?$/);
    }
    // Handles are unique regardless of case from now on.
    isNotNull(db.findUserByHandle("QUIET-HARBOR"));
    throws(() => {
      db.insertUser({
        publicId: "x",
        webauthnUserId: "y",
        name: "Quiet-Harbor",
        createdAt: 0,
      });
    }, /UNIQUE constraint failed/);
  } finally {
    db.close();
  }
  // Opening again does not migrate twice.
  const again = new Database(filename);
  again.close();
});

test("handle reservations", () => {
  const db = new Database(":memory:");
  try {
    isFalse(db.isHandleTaken("calm-otter", 100));
    db.reserveHandle("Calm-Otter", "a", 200);
    isTrue(db.isHandleTaken("calm-otter", 100));
    isTrue(db.isHandleTaken("CALM-OTTER", 100, "b"));
    isFalse(db.isHandleTaken("calm-otter", 100, "a"));
    isFalse(db.isHandleTaken("calm-otter", 200));
    db.releaseHandle("calm-otter", "b");
    isTrue(db.isHandleTaken("calm-otter", 100));
    db.releaseHandle("calm-otter", "a");
    isFalse(db.isHandleTaken("calm-otter", 100));
    db.reserveHandle("calm-otter", "a", 200);
    equal(db.deleteExpiredHandleReservations(199), 0);
    equal(db.deleteExpiredHandleReservations(200), 1);
  } finally {
    db.close();
  }
});

test("count page visits per UTC day", () => {
  const db = new Database(":memory:");
  try {
    deepEqual(db.listPageVisits(), []);
    db.countPageVisit(Date.UTC(2027, 0, 2, 0, 0));
    db.countPageVisit(Date.UTC(2027, 0, 2, 23, 59));
    db.countPageVisit(Date.UTC(2027, 0, 3, 0, 0));
    deepEqual(db.listPageVisits(), [
      { day: "2027-01-02", count: 2 },
      { day: "2027-01-03", count: 1 },
    ]);
  } finally {
    db.close();
  }
});
