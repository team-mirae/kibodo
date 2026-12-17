// The format rules for account handles, for live validation in the form. The
// backend checks the same rules (kibodo-backend/lib/handle.ts, keep the two in
// sync) and also rejects reserved, offensive and taken handles.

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

/** Problems that are normal while still typing, shown only on leaving the field. */
export function isTransientProblem(problem: HandleProblem): boolean {
  return problem === "too-short" || problem === "end-hyphen";
}
