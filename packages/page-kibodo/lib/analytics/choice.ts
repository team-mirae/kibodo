import { booleanProp, type Settings } from "@keybr/settings";

/** Whether analytics are allowed, synced with the other settings. */
export const analyticsProp = booleanProp("kibodo.analytics", true);

/**
 * The choice is also kept in this browser on its own, because the settings
 * change with the account: signing in or out must not undo an opt-out.
 */
const CHOICE_KEY = "kibodo.analytics";
const NOTICE_KEY = "kibodo.analyticsNotice";

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Storage is blocked, the choice lasts until the page is closed.
  }
}

export function isBrowserOptedOut(): boolean {
  return read(CHOICE_KEY) === "off";
}

/** Whether the user switched analytics on in this browser. */
export function isBrowserOptedIn(): boolean {
  return read(CHOICE_KEY) === "on";
}

export function storeBrowserChoice(optedOut: boolean): void {
  write(CHOICE_KEY, optedOut ? "off" : "on");
}

export function isNoticeSeen(): boolean {
  return read(NOTICE_KEY) === "seen";
}

export function storeNoticeSeen(): void {
  write(NOTICE_KEY, "seen");
}

/** Whether the settings say anything about analytics, yes or no. */
export function hasChoice(settings: Settings): boolean {
  return analyticsProp.key in settings.toJSON();
}
