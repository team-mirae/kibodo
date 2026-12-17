import { randomBytes } from "node:crypto";
import { tmpdir } from "node:os";
import { resolve } from "node:path";

function getDataDir() {
  return resolve(tmpdir(), `keybr-tests-${randomBytes(6).toString("hex")}`);
}

function getPublicDir() {
  return resolve(import.meta.dirname, "..", "..", "..", "root", "public");
}

process.env.DATA_DIR ??= getDataDir();
process.env.PUBLIC_DIR ??= getPublicDir();

process.env.COOKIE_DOMAIN = "";
process.env.COOKIE_PATH = "/";
process.env.COOKIE_SECURE = "false";
