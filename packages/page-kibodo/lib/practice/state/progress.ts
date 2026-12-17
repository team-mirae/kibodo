import { type LoadingEventListener } from "@keybr/lang";
import { type Lesson, MutableDailyGoal } from "@keybr/lesson";
import {
  MutableKeyStatsMap,
  MutableStreakList,
  MutableSummaryStats,
  type Result,
} from "@keybr/result";
import { type Settings } from "@keybr/settings";

export class Progress {
  readonly #settings: Settings;
  readonly #lesson: Lesson;
  readonly #results: Result[];
  readonly #keyStatsMap: MutableKeyStatsMap;
  readonly #summaryStats: MutableSummaryStats;
  readonly #streakList: MutableStreakList;
  readonly #dailyGoal: MutableDailyGoal;

  constructor(settings: Settings, lesson: Lesson) {
    this.#settings = settings;
    this.#lesson = lesson;
    this.#results = [];
    this.#keyStatsMap = new MutableKeyStatsMap(this.#lesson.letters);
    this.#summaryStats = new MutableSummaryStats();
    this.#streakList = new MutableStreakList();
    this.#dailyGoal = new MutableDailyGoal(this.#settings);
  }

  async *seedAsync(
    results: readonly Result[],
    listener: LoadingEventListener | null = null,
  ) {
    // We assume that the given array of results is append-only,
    // so finding new results is a matter of comparing the array lengths.
    // This function appends all the remaining results in chunks.
    // The returned async iterator must be called repeatedly
    // to complete the seeding.
    while (true) {
      const { length } = this.#results;
      if (length < results.length) {
        for (const result of results.slice(length, length + 100)) {
          this.append(result);
        }
        if (listener != null) {
          listener({ total: results.length, current: length });
        }
        yield null; // Yield to the browser event loop, unfreeze the UI.
      } else {
        break;
      }
    }
  }

  seed(results: readonly Result[]) {
    // We assume that the given array of results is append-only,
    // so finding new results is a matter of comparing the array lengths.
    // This function appends all the remaining results.
    const { length } = this.#results;
    if (length < results.length) {
      for (const result of results.slice(length)) {
        this.append(result);
      }
    }
  }

  append(result: Result) {
    this.#results.push(result);
    this.#keyStatsMap.append(result);
    this.#summaryStats.append(result);
    this.#streakList.append(result);
    this.#dailyGoal.append(result);
  }

  get results(): readonly Result[] {
    return this.#results;
  }

  get settings() {
    return this.#settings;
  }

  get lesson() {
    return this.#lesson;
  }

  get keyStatsMap() {
    return this.#keyStatsMap;
  }

  get summaryStats() {
    return this.#summaryStats;
  }

  get streakList() {
    return this.#streakList;
  }

  get dailyGoal() {
    return this.#dailyGoal;
  }
}
