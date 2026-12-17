/**
 * Whether the user is on an Apple platform, where Alt is called Option.
 */
export function isApple(
  platform: string = typeof navigator !== "undefined" ? navigator.platform : "",
): boolean {
  return /mac|iphone|ipad|ipod/i.test(platform);
}

/**
 * Formats an Alt/Option shortcut, e.g. "⌥1" on a Mac and "Alt+1" elsewhere.
 */
export function altShortcut(key: string, apple: boolean = isApple()): string {
  return apple ? `⌥${key}` : `Alt+${key}`;
}
