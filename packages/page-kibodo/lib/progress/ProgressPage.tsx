import { useKeyboard } from "@keybr/keyboard";
import { Card, CtrlCat, Label } from "@keybr/kibodo-ui";
import { type Lesson, lessonProps, Vocabulary } from "@keybr/lesson";
import { LessonLoader } from "@keybr/lesson-loader";
import { makeKeyStatsMap, uiProps, useResults } from "@keybr/result";
import { ResultLoader } from "@keybr/result-loader";
import { SettingsContext, useSettings } from "@keybr/settings";
import { type ReactNode, useMemo, useState } from "react";
import { useAccount } from "../account/AccountProvider.tsx";
import { KeyboardView } from "../keyboard/KeyboardView.tsx";
import { kibodoProps } from "../settings/props.ts";
import { formatNumber, formatSpeed, topSpeed } from "../stats/speed.ts";
import {
  formatDate,
  formatDuration,
  keyRows,
  lessonsSince,
  slowKeys,
} from "./model.ts";
import * as styles from "./Progress.module.less";

export function ProgressPage(): ReactNode {
  return (
    <ResultLoader>
      <GuidedSettings>
        <LessonLoader>
          {(lesson) => <ProgressView lesson={lesson} />}
        </LessonLoader>
      </GuidedSettings>
    </ResultLoader>
  );
}

/** Key statistics always come from the word lessons, not from code. */
function GuidedSettings({ children }: { readonly children: ReactNode }) {
  const context = useSettings();
  const value = useMemo(() => {
    const { settings } = context;
    return settings.get(lessonProps.vocabulary) === Vocabulary.CODE
      ? {
          ...context,
          settings: settings.set(lessonProps.vocabulary, Vocabulary.MODERN),
        }
      : context;
  }, [context]);
  return (
    <SettingsContext.Provider value={value}>
      {children}
    </SettingsContext.Provider>
  );
}

const day = 24 * 60 * 60 * 1000;

function ProgressView({ lesson }: { readonly lesson: Lesson }): ReactNode {
  const { settings } = useSettings();
  const { account } = useAccount();
  const keyboard = useKeyboard();
  const { results: allResults } = useResults();
  // Each language and input method has its own progress.
  const results = useMemo(
    () => lesson.filter(allResults),
    [lesson, allResults],
  );
  const unit = settings.get(uiProps.speedUnit);
  const target = settings.get(lessonProps.targetSpeed);

  const stats = useMemo(() => {
    const keyStatsMap = makeKeyStatsMap(lesson.letters, results);
    const lessonKeys = lesson.update(keyStatsMap);
    const rows = keyRows(keyStatsMap, lessonKeys);
    const learned = rows.filter((row) => row.included);
    const nextKey = rows.find((row) => !row.included) ?? null;
    let best = null;
    for (const result of results) {
      if (best == null || unit.speed(result) > unit.speed(best)) {
        best = result;
      }
    }
    return { rows, learned, nextKey, best };
  }, [lesson, results, unit]);

  const [now] = useState(() => Date.now());
  const recent = results.slice(-30);
  const recentSpeeds = recent.map((result) => unit.speed(result));
  const maxSpeed = Math.max(1, ...recentSpeeds);
  const totalTime = results.reduce((sum, { time }) => sum + time, 0);
  const slow = slowKeys(stats.rows, target);

  if (results.length === 0) {
    return (
      <div className={styles.root}>
        <div className={styles.empty}>
          <CtrlCat width={200} />
          <h1 className={styles.title}>No lessons yet</h1>
          <p className={styles.subtitle}>
            Ctrl is waiting. Type a lesson on the Practice page and your
            progress shows up here.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.root}>
      <div className={styles.heading}>
        <h1 className={styles.title}>Progress</h1>
        <span className={styles.subtitle}>
          {account != null
            ? `Synced to your account · ${account.name}`
            : "Stored in this browser · sign in with a passkey to keep it across devices"}
        </span>
      </div>
      <div className={styles.cards}>
        <Card label="Lessons" className={styles.flex}>
          <div className={styles.big}>
            {formatNumber(lessonsSince(results, now - 30 * day))}
          </div>
          <div className={styles.note}>last 30 days</div>
        </Card>
        <Card label="Time typing" className={styles.flex}>
          <div className={styles.big}>{formatDuration(totalTime)}</div>
          <div className={styles.note}>total</div>
        </Card>
        <Card label="Top speed" className={styles.flex}>
          <div className={styles.big}>
            {formatSpeed(topSpeed(unit, results))} {unit.id}
          </div>
          <div className={styles.note}>
            {stats.best != null
              ? formatDate(stats.best.timeStamp)
              : "no lessons yet"}
          </div>
        </Card>
        <Card label="Keys learned" className={styles.flex}>
          <div className={styles.big}>
            {stats.learned.length} / {stats.rows.length}
          </div>
          <div className={styles.note}>
            {stats.nextKey != null
              ? `next: ${stats.nextKey.label}`
              : "all keys learned"}
          </div>
        </Card>
      </div>
      <div className={styles.cards}>
        <Card className={styles.chartCard}>
          <Label className={styles.cardLabel}>Speed per lesson · last 30</Label>
          <div className={styles.bars}>
            {recentSpeeds.map((speed, i) => (
              <div
                key={i}
                className={
                  i === recentSpeeds.length - 1 ? styles.barLast : styles.bar
                }
                style={{ blockSize: `${(speed / maxSpeed) * 100}%` }}
                title={`${formatSpeed(speed)} ${unit.id}`}
              />
            ))}
          </div>
          <div className={styles.axis}>
            <span>
              {recent.length > 0 ? formatDate(recent[0].timeStamp) : ""}
            </span>
            <span>
              {recent.length > 0
                ? formatDate(recent[recent.length - 1].timeStamp)
                : ""}
            </span>
          </div>
        </Card>
        <Card className={styles.keysCard}>
          <Label className={styles.cardLabel}>
            Per key · target {formatNumber(target)} cpm
          </Label>
          {stats.learned.map((row) => (
            <div key={row.codePoint} className={styles.keyRow}>
              <span className={styles.keyLetter}>{row.label}</span>
              <div className={styles.track}>
                <div
                  className={
                    row.cpm != null && row.cpm < target
                      ? styles.fillSlow
                      : styles.fill
                  }
                  style={{
                    inlineSize: `${Math.min(100, ((row.cpm ?? 0) / (target * 1.5)) * 100)}%`,
                  }}
                />
              </div>
              <span className={styles.keyValue}>
                {row.cpm != null
                  ? `${formatNumber(Math.round(row.cpm))} cpm`
                  : "–"}
                {" · "}
                {row.accuracy != null
                  ? `${formatNumber(Math.round(row.accuracy * 100))}%`
                  : "–"}
              </span>
            </div>
          ))}
        </Card>
      </div>
      <Card>
        <Label className={styles.cardLabel}>
          Key heatmap · slow keys in red
        </Label>
        <KeyboardView
          keyboard={keyboard}
          marked={slow}
          kana={settings.get(kibodoProps.kana)}
          fingerZones={false}
        />
      </Card>
    </div>
  );
}
