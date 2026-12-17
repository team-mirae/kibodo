// Builds kibodo's frontend into Vercel's Build Output API layout, for
// `vercel deploy --prebuilt`:
//
//   .vercel/output/static/        root/public (the browser bundle, favicons)
//   .vercel/output/functions/index.func/   the frontend server (root/lib)
//
// Static files are served by Vercel first; everything else (the five pages
// and the /_/ API that forwards to the backend) goes to the function.
//
// Usage: npm run compile && npm run build && node scripts/vercel-build.mjs

import { cpSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dirname, "..");
const out = join(root, ".vercel", "output");
const fn = join(out, "functions", "index.func");

rmSync(out, { recursive: true, force: true });
mkdirSync(fn, { recursive: true });

cpSync(join(root, "root", "public"), join(out, "static"), {
  recursive: true,
  filter: (src) => !src.endsWith(".map"),
});
cpSync(join(root, "root", "lib"), join(fn, "lib"), {
  recursive: true,
  filter: (src) => !src.endsWith(".map"),
});
// The server only needs the asset manifest from the public directory.
mkdirSync(join(fn, "public", "assets"), { recursive: true });
cpSync(
  join(root, "root", "public", "assets", "manifest.json"),
  join(fn, "public", "assets", "manifest.json"),
);
writeFileSync(join(fn, "package.json"), '{ "type": "commonjs" }\n');
writeFileSync(
  join(fn, "index.js"),
  `"use strict";
process.env.PUBLIC_DIR = require("node:path").join(__dirname, "public");
module.exports = require("./lib/vercel.js");
`,
);
writeFileSync(
  join(fn, ".vc-config.json"),
  JSON.stringify(
    {
      runtime: "nodejs24.x",
      handler: "index.js",
      launcherType: "Nodejs",
      shouldAddHelpers: false,
      supportsResponseStreaming: true,
      regions: ["icn1"],
      maxDuration: 30,
      memory: 1024,
    },
    null,
    2,
  ) + "\n",
);
writeFileSync(
  join(out, "config.json"),
  JSON.stringify(
    {
      version: 3,
      routes: [
        {
          src: "/assets/(.*)",
          headers: { "Cache-Control": "public, max-age=31536000, immutable" },
          continue: true,
        },
        { handle: "filesystem" },
        { src: "/(.*)", dest: "/index" },
      ],
    },
    null,
    2,
  ) + "\n",
);
console.log(`Wrote ${out}`);
