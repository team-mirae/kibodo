/**
 * Whether the user is on an Apple platform, where Alt is called Option.
 */
export function isApple(
  platform: string = typeof navigator !== "undefined" ? navigator.platform : "",
): boolean {
  return /mac|iphone|ipad|ipod/i.test(platform);
}

/**
 * Whether the user is on an iPhone or iPad. iPadOS reports itself as a Mac,
 * so this also checks for a touch screen, which Macs do not have.
 */
export function isAppleTouch(
  platform: string = typeof navigator !== "undefined" ? navigator.platform : "",
  maxTouchPoints: number = typeof navigator !== "undefined"
    ? navigator.maxTouchPoints
    : 0,
): boolean {
  return (
    /iphone|ipad|ipod/i.test(platform) ||
    (/mac/i.test(platform) && maxTouchPoints > 1)
  );
}

/**
 * Formats an Alt/Option shortcut, e.g. "⌥1" on a Mac and "Alt+1" elsewhere.
 */
export function altShortcut(key: string, apple: boolean = isApple()): string {
  return apple ? `⌥${key}` : `Alt+${key}`;
}
