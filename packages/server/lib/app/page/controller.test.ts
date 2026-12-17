import { test } from "node:test";
import { Application } from "@fastr/core";
import { load } from "cheerio";
import { equal } from "rich-assert";
import { kMain } from "../module.ts";
import { TestContext } from "../test/context.ts";
import { startApp } from "../test/request.ts";

const context = new TestContext();

for (const path of ["/", "/progress", "/settings", "/sign-in", "/about"]) {
  test(`load page "${path}"`, async () => {
    const request = startApp(context.get(Application, kMain));

    const response = await request
      .GET(path)
      .header("X-Forwarded-Host", "www.keybr.com")
      .header("X-Forwarded-Proto", "https")
      .send();

    equal(response.status, 200);
    equal(response.headers.get("Content-Type"), "text/html; charset=UTF-8");

    const $ = load(await response.body.text());
    equal($("script#page-data").length, 1);
    equal($("#root").length, 1);
    equal($("html").attr("lang"), "en");
  });
}

for (const path of [
  "/account",
  "/help",
  "/high-scores",
  "/layouts",
  "/multiplayer",
  "/profile",
  "/typing-test",
  "/terms-of-service",
  "/privacy-policy",
  "/de",
  "/de/progress",
]) {
  test(`old page "${path}" is gone`, async () => {
    const request = startApp(context.get(Application, kMain));

    const response = await request
      .GET(path)
      .header("X-Forwarded-Host", "www.keybr.com")
      .header("X-Forwarded-Proto", "https")
      .send();

    equal(response.status, 404);
  });
}
