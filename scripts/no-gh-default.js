// team-mirae/kibodo is a GitHub fork of aradzie/keybr.com. `gh repo clone` of a
// fork adds an `upstream` remote pointing at the parent and marks it
// `gh-resolved = base`, which makes every later `gh` command (issues, PRs, API
// calls) target aradzie/keybr.com. We never pull from or contribute back to the
// parent, so this runs from `postinstall`, removes any remote that points at
// aradzie/keybr.com, and clears any leftover `gh-resolved` marker. It never fails
// the install: outside a git checkout (Docker, Vercel) it does nothing.

import { execFileSync } from "node:child_process";

function git(...args) {
  return execFileSync("git", args, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  });
}

function lines(...args) {
  try {
    return git(...args)
      .split("\n")
      .filter((line) => line !== "");
  } catch {
    // Not a git checkout, git missing, or no matching keys.
    return [];
  }
}

for (const line of lines(
  "config",
  "--local",
  "--get-regexp",
  "^remote\\..*\\.url$",
)) {
  const [key, url] = line.split(" ");
  if (/github\.com[/:]aradzie\/keybr\.com(\.git)?$/i.test(url ?? "")) {
    const name = key.slice("remote.".length, -".url".length);
    try {
      git("remote", "remove", name);
      console.log(`no-gh-default: removed remote ${name} (${url})`);
    } catch {
      // Leave it if git refuses; the gh-resolved cleanup below still runs.
    }
  }
}

for (const line of lines(
  "config",
  "--local",
  "--get-regexp",
  "^remote\\..*\\.gh-resolved$",
)) {
  const key = line.split(" ")[0];
  try {
    git("config", "--local", "--unset-all", key);
    console.log(`no-gh-default: removed ${key}`);
  } catch {
    // Already gone.
  }
}
