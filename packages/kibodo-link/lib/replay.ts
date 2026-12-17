/** Max accepted difference between the sender's and the receiver's clocks. */
export const MAX_SKEW_MS = 60_000;

export type ReplayGuardOptions = {
  /** Max accepted clock skew, in milliseconds. */
  readonly maxSkewMs?: number;
  /** Max number of remembered request ids. */
  readonly maxEntries?: number;
  /** Clock, for tests. */
  readonly now?: () => number;
};

export type ReplayVerdict = "ok" | "skew" | "replay" | "full";

/**
 * Remembers the ids of recently accepted requests to reject replays.
 *
 * A request is only accepted if its timestamp is within the skew window, so
 * ids only need to be remembered for as long as their timestamps would still
 * be accepted. The cache is bounded; when it is full of still-valid ids, new
 * requests are refused (fail closed) instead of forgetting ids early.
 */
export class ReplayGuard {
  readonly #maxSkewMs: number;
  readonly #maxEntries: number;
  readonly #now: () => number;
  /** Request id -> expiry time, in insertion order. */
  readonly #seen = new Map<string, number>();

  constructor({
    maxSkewMs = MAX_SKEW_MS,
    maxEntries = 100_000,
    now = Date.now,
  }: ReplayGuardOptions = {}) {
    this.#maxSkewMs = maxSkewMs;
    this.#maxEntries = maxEntries;
    this.#now = now;
  }

  get size(): number {
    return this.#seen.size;
  }

  /** Checks the timestamp only, without remembering anything. */
  checkTime(time: number): boolean {
    return Math.abs(this.#now() - time) <= this.#maxSkewMs;
  }

  /**
   * Checks and remembers a request id.
   * Call only after the request was authenticated.
   */
  accept(id: string, time: number): ReplayVerdict {
    const now = this.#now();
    if (Math.abs(now - time) > this.#maxSkewMs) {
      return "skew";
    }
    this.#prune(now);
    if (this.#seen.has(id)) {
      return "replay";
    }
    if (this.#seen.size >= this.#maxEntries) {
      return "full";
    }
    // The id must be remembered until its timestamp falls out of the window.
    this.#seen.set(id, time + this.#maxSkewMs);
    return "ok";
  }

  #prune(now: number): void {
    // Entries are mostly in expiry order, since timestamps are close to "now".
    // Stop at the first live entry to keep pruning cheap; stragglers are
    // removed on later calls.
    for (const [id, expires] of this.#seen) {
      if (expires < now) {
        this.#seen.delete(id);
      } else {
        break;
      }
    }
    if (this.#seen.size >= this.#maxEntries) {
      // Full: do a complete sweep before giving up.
      for (const [id, expires] of this.#seen) {
        if (expires < now) {
          this.#seen.delete(id);
        }
      }
    }
  }
}
