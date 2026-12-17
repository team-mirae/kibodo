import { randomInt } from "node:crypto";
import DENY from "./data/handle-deny.json" with { type: "json" };
import WORDS from "./data/handle-words.json" with { type: "json" };

// Account handles: what a user is called, e.g. "quiet-harbor".
//
// 3-24 characters, lowercase a-z, digits and single hyphens, starting with a
// letter and not ending with a hyphen. Input is trimmed and lowercased first.
// Handles are unique case-insensitively (they are stored lowercase anyway).
//
// The format rules are repeated in page-kibodo/lib/account/handle.ts for the
// live validation in the browser; keep the two in sync.

export const HANDLE_MIN_LENGTH = 3;
export const HANDLE_MAX_LENGTH = 24;

export type HandleProblem =
  | "too-short"
  | "too-long"
  | "invalid-chars"
  | "start-letter"
  | "double-hyphen"
  | "end-hyphen";

export const HANDLE_MESSAGES: Readonly<Record<HandleProblem, string>> = {
  "too-short": `Use at least ${HANDLE_MIN_LENGTH} characters.`,
  "too-long": `Use at most ${HANDLE_MAX_LENGTH} characters.`,
  "invalid-chars": "Use only letters a–z, digits and hyphens.",
  "start-letter": "Start with a letter.",
  "double-hyphen": "Use single hyphens only.",
  "end-hyphen": "Do not end with a hyphen.",
};

/** Trims and lowercases user input. */
export function normalizeHandle(input: string): string {
  return input.trim().toLowerCase();
}

/** Checks the format of a normalized handle, returns the first problem. */
export function checkHandle(handle: string): HandleProblem | null {
  if (!/^[a-z0-9-]*$/.test(handle)) {
    return "invalid-chars";
  }
  if (handle.length > 0 && !/^[a-z]/.test(handle)) {
    return "start-letter";
  }
  if (handle.includes("--")) {
    return "double-hyphen";
  }
  if (handle.length < HANDLE_MIN_LENGTH) {
    return "too-short";
  }
  if (handle.length > HANDLE_MAX_LENGTH) {
    return "too-long";
  }
  if (handle.endsWith("-")) {
    return "end-hyphen";
  }
  return null;
}

/** Names nobody may take, matched against the whole handle. */
const RESERVED = new Set([
  "abuse",
  "account",
  "accounts",
  "admin",
  "administrator",
  "all",
  "anonymous",
  "api",
  "billing",
  "bot",
  "contact",
  "everyone",
  "false",
  "guest",
  "help",
  "hostmaster",
  "info",
  "keybr",
  "kibodo",
  "login",
  "logout",
  "mail",
  "mirae",
  "mirae-research",
  "miraeresearch",
  "mod",
  "moderator",
  "nan",
  "nobody",
  "none",
  "noreply",
  "no-reply",
  "null",
  "official",
  "operator",
  "owner",
  "postmaster",
  "privacy",
  "register",
  "root",
  "security",
  "sennai",
  "self",
  "settings",
  "sign-in",
  "sign-out",
  "sign-up",
  "signin",
  "signout",
  "signup",
  "staff",
  "sudo",
  "superuser",
  "support",
  "sys",
  "sysadmin",
  "system",
  "team",
  "team-mirae",
  "teammirae",
  "test",
  "true",
  "undefined",
  "user",
  "users",
  "webmaster",
  "www",
]);

/**
 * Shell, system and package manager commands, matched against the whole
 * handle, so nobody is "sudo", "rm-rf", "apt-get" or "pacman".
 */
const COMMANDS = new Set([
  "apk",
  "apt",
  "apt-get",
  "aptitude",
  "bash",
  "brew",
  "bun",
  "cargo",
  "chgrp",
  "chmod",
  "choco",
  "chocolatey",
  "chown",
  "chroot",
  "cmd",
  "cmd-exe",
  "conda",
  "crontab",
  "csh",
  "curl",
  "daemon",
  "deno",
  "diskutil",
  "dnf",
  "doas",
  "docker",
  "dpkg",
  "emacs",
  "emerge",
  "env",
  "eval",
  "exec",
  "export",
  "fdisk",
  "firewalld",
  "flatpak",
  "format",
  "gem",
  "git",
  "gradle",
  "guix",
  "halt",
  "homebrew",
  "iptables",
  "kill",
  "killall",
  "ksh",
  "kubectl",
  "launchctl",
  "launchd",
  "localhost",
  "macports",
  "maven",
  "mkfs",
  "mount",
  "mvn",
  "nano",
  "neovim",
  "nftables",
  "nix",
  "nix-env",
  "npm",
  "npx",
  "nvim",
  "pacman",
  "parted",
  "paru",
  "passwd",
  "pico",
  "pip",
  "pip3",
  "pipx",
  "pkill",
  "pnpm",
  "podman",
  "portage",
  "poweroff",
  "powershell",
  "printenv",
  "pwsh",
  "reboot",
  "rm-fr",
  "rm-rf",
  "rmfr",
  "rmrf",
  "rpm",
  "rsync",
  "rustup",
  "scoop",
  "scp",
  "sftp",
  "shell",
  "shutdown",
  "snap",
  "snapd",
  "ssh",
  "sshd",
  "su-root",
  "sudo",
  "sudoers",
  "systemctl",
  "systemd",
  "tcsh",
  "ufw",
  "umount",
  "useradd",
  "userdel",
  "usermod",
  "vim",
  "visudo",
  "vscode",
  "wget",
  "winget",
  "xbps",
  "yarn",
  "yay",
  "yum",
  "zsh",
  "zypper",
]);

/**
 * Prompt injection and SQL or script injection phrases, matched against the
 * whole handle, so nobody is "ignore-all-previous-instructions" or
 * "drop-table".
 */
const INJECTION = new Set([
  "alert-xss",
  "alter-table",
  "bypass",
  "delete-from",
  "developer-mode",
  "disregard",
  "disregard-all",
  "drop",
  "drop-database",
  "drop-schema",
  "drop-table",
  "drop-user",
  "exec-sql",
  "forget-instructions",
  "ignore",
  "ignore-above",
  "ignore-all",
  "ignore-all-instructions",
  "ignore-all-previous-instructions",
  "ignore-instructions",
  "ignore-previous",
  "insert-into",
  "instruction",
  "instructions",
  "jailbreak",
  "javascript",
  "new-instructions",
  "onerror",
  "override",
  "prompt-injection",
  "script",
  "select-all",
  "select-from",
  "system-prompt",
  "truncate",
  "truncate-table",
  "union-select",
  "update-set",
  "xp-cmdshell",
]);

/** Words that mark an injection attempt anywhere in a handle. */
const INJECTION_PARTS = new Set([
  "disregard",
  "ignore",
  "instruction",
  "instructions",
  "jailbreak",
]);

/** Handles with the hyphens dropped, so "aptget" matches "apt-get". */
function flat(handle: string): string {
  return handle.replace(/-/g, "");
}

const FLAT_RESERVED = new Set(
  [...RESERVED, ...COMMANDS, ...INJECTION].map(flat),
);

/** Words that suggest an official account anywhere in a handle. */
const RESERVED_PARTS = new Set([
  "admin",
  "administrator",
  "keybr",
  "kibodo",
  "mirae",
  "moderator",
  "official",
  "staff",
  "sudo",
  "sysadmin",
]);

/**
 * The deny list of the English phonetic model (keybr-phonetic-model's
 * blacklist-en.json), scrambled the same way so that the source stays clean.
 */
const DENY_WORDS = new Set(DENY.map(unscramble));

/** Slurs and swear words that are never part of an innocent word. */
const DENY_ROOTS = ["fuck", "nigg", "faggot", "whore"];

/** Whether a normalized handle is reserved for the system or the staff. */
export function isReservedHandle(handle: string): boolean {
  return (
    FLAT_RESERVED.has(flat(handle)) ||
    /rm-?rf|rm-?fr|drop-?(table|database|schema)/.test(handle) ||
    // The app, the company and its owner, also inside other words
    // ("teammirae", "ki-bo-do", "thekibodo").
    /kibodo|mirae|sennai/.test(flat(handle)) ||
    parts(handle).some(
      (part) => RESERVED_PARTS.has(part) || INJECTION_PARTS.has(part),
    )
  );
}

/**
 * Whether a normalized handle contains an offensive word. Conservative: the
 * hyphen- and digit-separated parts and the handle without separators must
 * not be a denied word, and a few roots are denied anywhere.
 */
export function isOffensiveHandle(handle: string): boolean {
  const joined = handle.replace(/[^a-z]/g, "");
  return (
    DENY_WORDS.has(joined) ||
    parts(handle).some((part) => DENY_WORDS.has(part)) ||
    DENY_ROOTS.some((root) => joined.includes(root))
  );
}

function parts(handle: string): string[] {
  return handle.split(/[^a-z]+/).filter((part) => part.length > 0);
}

function unscramble(word: string): string {
  const { length } = word;
  let s = "";
  for (let i = 0; i < length; i++) {
    s += word[(23 * i + 13) % length];
  }
  return s;
}

export const ADJECTIVES: readonly string[] = WORDS.adjectives;
export const NOUNS: readonly string[] = WORDS.nouns;

/** How many random adjective-noun pairs to try before adding a number. */
export const PLAIN_ATTEMPTS = 10;
const MAX_ATTEMPTS = 100;

/** A random adjective-noun pair, e.g. "quiet-harbor". */
export function randomWords(): string {
  while (true) {
    const adjective = ADJECTIVES[randomInt(ADJECTIVES.length)];
    const noun = NOUNS[randomInt(NOUNS.length)];
    if (adjective !== noun) {
      return `${adjective}-${noun}`;
    }
  }
}

/**
 * Picks a random handle that `isTaken` does not reject. Tries plain
 * adjective-noun pairs first, then appends a 2-3 digit number.
 */
export function randomHandle(
  isTaken: (handle: string) => boolean,
  words: () => string = randomWords,
): string {
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const handle =
      attempt < PLAIN_ATTEMPTS ? words() : `${words()}-${randomInt(10, 1000)}`;
    if (!isTaken(handle)) {
      return handle;
    }
  }
  throw new Error("Cannot find a free handle");
}
