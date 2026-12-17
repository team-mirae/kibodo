import { test } from "node:test";
import { Application } from "@fastr/core";
import { load } from "cheerio";
import { deepEqual, equal } from "rich-assert";
import { type ElementCompact, xml2js } from "xml-js";
import { kMain } from "../module.ts";
import { TestContext } from "../test/context.ts";
import { startApp } from "../test/request.ts";

const context = new TestContext();

test("load sitemap.xml", async () => {
  const request = startApp(context.get(Application, kMain));

  const response = await request
    .GET("/sitemap.xml")
    .header("X-Forwarded-Host", "www.keybr.com")
    .header("X-Forwarded-Proto", "https")
    .send();
  const body = await response.body.text();

  equal(response.status, 200);
  equal(response.headers.get("Content-Type"), "application/xml; charset=UTF-8");

  const sitemap = xml2js(body, { compact: true }) as ElementCompact;
  let entries = sitemap["urlset"]["url"];
  entries = Array.isArray(entries) ? entries : [entries];
  const urls: string[] = entries.map((entry: any) => entry["loc"]._text);
  deepEqual(
    urls.map((url) => new URL(url).pathname),
    ["/", "/progress", "/settings", "/sign-in", "/about"],
  );

  for (const url of urls) {
    const response = await request
      .GET(new URL(url).pathname)
      .header("X-Forwarded-Host", "www.keybr.com")
      .header("X-Forwarded-Proto", "https")
      .send();

    equal(response.status, 200);
    const $ = load(await response.body.text());
    equal($("#root").length, 1);
  }
});
