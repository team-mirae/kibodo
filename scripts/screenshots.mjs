// Takes the README screenshots of a running kibodo, in a fresh headless Chrome.
//
// Usage: node scripts/screenshots.mjs [url] [out-dir]
//   url      defaults to http://localhost:3000
//   out-dir  defaults to docs/screenshots
//
// Needs Google Chrome, the frontend server and the backend. It types a few
// lessons first, so the stats, the keys strip and the progress page have
// something to show; that data lives only in the throwaway browser profile.

import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

const base = (process.argv[2] ?? "http://localhost:3000").replace(/\/$/, "");
const outDir = resolve(process.argv[3] ?? "docs/screenshots");
const chromePath =
  process.env.CHROME ??
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const port = 9333;
const width = 1440;
const height = 900;

mkdirSync(outDir, { recursive: true });
const profile = mkdtempSync(join(tmpdir(), "kibodo-screenshots-"));
const chrome = spawn(
  chromePath,
  [
    "--headless=new",
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${profile}`,
    "--no-first-run",
    "--no-default-browser-check",
    "--hide-scrollbars",
    `--window-size=${width},${height}`,
    "about:blank",
  ],
  { stdio: "ignore" },
);

try {
  const page = await connect();
  await page.send("Emulation.setDeviceMetricsOverride", {
    width,
    height,
    deviceScaleFactor: 2,
    mobile: false,
  });

  await page.open(`${base}/`);
  await page.waitFor(`document.querySelector('[aria-label="Vocabulary"]')`);
  await typeLessons(page, 1100);
  await page.shoot("practice.png");

  await page.altDigit(3);
  await page.waitFor(`document.querySelector('[class*="caption"]')`);
  await page.typeChars(12);
  await page.shoot("practice-code.png");

  await page.altDigit(4);
  await page.waitFor(`document.querySelector('[aria-label="Literature"]')`);
  await page.typeChars(18);
  await page.shoot("practice-literature.png");

  await page.altDigit(1);
  await sleep(1500);

  await page.setSetting("keyboard.geometry", "rc1jis");
  await page.open(`${base}/`);
  await page.waitFor(`document.querySelector('[aria-label="Vocabulary"]')`);
  await page.typeChars(10);
  await page.shoot("practice-rc1.png");
  await page.setSetting("keyboard.geometry", "hhkbjp");

  for (const name of ["progress", "settings", "sign-in", "about"]) {
    await page.open(`${base}/${name}`);
    await sleep(2500);
    await page.shoot(`${name}.png`);
  }
  console.log(`Screenshots written to ${outDir}`);
} finally {
  chrome.kill();
  await sleep(500);
  rmSync(profile, { recursive: true, force: true });
}

/** Types until `count` characters went in, which spans several lessons. */
async function typeLessons(page, count) {
  await page.typeChars(count);
  await sleep(1000);
}

async function connect() {
  let info = null;
  for (let i = 0; i < 50 && info == null; i++) {
    try {
      info = await (
        await fetch(`http://127.0.0.1:${port}/json/version`)
      ).json();
    } catch {
      await sleep(200);
    }
  }
  if (info == null) {
    throw new Error("Chrome did not start");
  }
  const ws = new WebSocket(info.webSocketDebuggerUrl);
  await new Promise((ok, fail) => {
    ws.onopen = ok;
    ws.onerror = fail;
  });
  let nextId = 1;
  const pending = new Map();
  ws.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    const waiter = pending.get(message.id);
    if (waiter != null) {
      pending.delete(message.id);
      if (message.error) {
        waiter.fail(new Error(JSON.stringify(message.error)));
      } else {
        waiter.ok(message.result);
      }
    }
  };
  const call = (method, params = {}, sessionId) =>
    new Promise((ok, fail) => {
      const id = nextId++;
      pending.set(id, { ok, fail });
      ws.send(JSON.stringify({ id, method, params, sessionId }));
    });
  const { targetId } = await call("Target.createTarget", {
    url: "about:blank",
  });
  const { sessionId } = await call("Target.attachToTarget", {
    targetId,
    flatten: true,
  });
  const send = (method, params) => call(method, params, sessionId);
  await send("Page.enable");
  await send("Runtime.enable");

  const evaluate = async (expression) =>
    (
      await send("Runtime.evaluate", {
        expression,
        returnByValue: true,
        awaitPromise: true,
      })
    ).result.value;

  const key = async (code, key, text, modifiers = 0) => {
    await send("Input.dispatchKeyEvent", {
      type: text ? "keyDown" : "rawKeyDown",
      code,
      key,
      text,
      unmodifiedText: text,
      modifiers,
    });
    await send("Input.dispatchKeyEvent", {
      type: "keyUp",
      code,
      key,
      modifiers,
    });
  };

  return {
    send,
    evaluate,
    async open(url) {
      await send("Page.navigate", { url });
      await sleep(1500);
    },
    async waitFor(expression, timeout = 30000) {
      const until = Date.now() + timeout;
      while (!(await evaluate(`!!(${expression})`))) {
        if (Date.now() > until) {
          throw new Error(`Timed out waiting for ${expression}`);
        }
        await sleep(200);
      }
      await sleep(500);
    },
    /** Types the character under the cursor, `count` times. */
    async typeChars(count) {
      for (let i = 0; i < count; i++) {
        const char = await evaluate(
          `document.querySelector('[class*="Practice-module__cursor"]')?.textContent ?? null`,
        );
        if (char == null) {
          await sleep(300);
          continue;
        }
        if (/^[a-z]$/.test(char)) {
          await key(`Key${char.toUpperCase()}`, char, char);
        } else if (/^[A-Z]$/.test(char)) {
          await key(`Key${char}`, char, char, 8 /* Shift */);
        } else if (/^\s|\u2423|\u00b7$/.test(char)) {
          await key("Space", " ", " ");
        } else {
          await send("Input.insertText", { text: char });
        }
        await sleep(110 + Math.random() * 90);
      }
    },
    async altDigit(n) {
      await key("AltLeft", "Alt", undefined, 1);
      await key(`Digit${n}`, "", undefined, 1);
      await key("AltLeft", "Alt", undefined, 0);
      await sleep(2500);
    },
    async setSetting(name, value) {
      await evaluate(
        `(() => { const s = JSON.parse(localStorage.getItem("settings") || "{}"); s[${JSON.stringify(name)}] = ${JSON.stringify(value)}; localStorage.setItem("settings", JSON.stringify(s)); })()`,
      );
    },
    async shoot(name) {
      const { data } = await send("Page.captureScreenshot", { format: "png" });
      writeFileSync(join(outDir, name), Buffer.from(data, "base64"));
      console.log(name);
    },
  };
}
