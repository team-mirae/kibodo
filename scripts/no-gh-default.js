// team-mirae/kibodo is a GitHub fork of aradzie/keybr.com. `gh repo clone` of a
// fork adds an `upstream` remote and marks it `gh-resolved = base`, which makes
// every later `gh` command (issues, PRs, API calls) target aradzie/keybr.com.
// Runs from `postinstall` and removes that marker from every remote. It never
// fails the install: outside a git checkout (Docker, Vercel) it does nothing.

import { execFileSync } from "node:child_process";

function git(...args) {
  return execFileSync("git", args, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  });
}

try {
  const entries = git(
    "config",
    "--local",
    "--get-regexp",
    "^remote\\..*\\.gh-resolved$",
  );
  for (const line of entries.split("\n")) {
    const key = line.split(" ")[0];
    if (key) {
      git("config", "--local", "--unset-all", key);
      console.log(`no-gh-default: removed ${key}`);
    }
  }
} catch {
  // Not a git checkout, git missing, or no gh-resolved keys: nothing to do.
}
