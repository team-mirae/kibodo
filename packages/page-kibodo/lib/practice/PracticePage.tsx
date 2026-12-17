import { catchError } from "@keybr/debug";
import { schedule } from "@keybr/lang";
import { type Lesson } from "@keybr/lesson";
import { LessonLoader } from "@keybr/lesson-loader";
import { LoadingProgress } from "@keybr/pages-shared";
import { type Result, useResults } from "@keybr/result";
import { ResultLoader } from "@keybr/result-loader";
import { useSettings } from "@keybr/settings";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { Controller } from "./Controller.tsx";
import { Progress } from "./state/progress.ts";

export function PracticePage(): ReactNode {
  return (
    <ResultLoader>
      <LessonLoader>
        {(lesson) => <ProgressUpdater lesson={lesson} />}
      </LessonLoader>
    </ResultLoader>
  );
}

function ProgressUpdater({ lesson }: { readonly lesson: Lesson }): ReactNode {
  const { results, appendResults } = useResults();
  const [progress, { total, current }] = useProgress(lesson, results);
  const handleResult = useCallback(
    (result: Result) => {
      if (progress != null && result.validate()) {
        progress.append(result);
        appendResults([result]);
      }
    },
    [progress, appendResults],
  );
  if (progress == null) {
    return <LoadingProgress total={total} current={current} />;
  }
  return <Controller progress={progress} onResult={handleResult} />;
}

function useProgress(lesson: Lesson, results: readonly Result[]) {
  const { settings } = useSettings();
  const [done, setDone] = useState<Progress | null>(null);
  const [loading, setLoading] = useState({ total: 0, current: 0 });
  const progress = useMemo(
    () => new Progress(settings, lesson),
    [settings, lesson],
  );
  useEffect(() => {
    // Seeding can take a while, interleave it with the browser event loop.
    const controller = new AbortController();
    const { signal } = controller;
    schedule(progress.seedAsync(lesson.filter(results), setLoading), { signal })
      .then(() => {
        setDone(progress);
      })
      .catch(catchError);
    return () => {
      controller.abort();
    };
  }, [progress, lesson, results]);
  return [done === progress ? progress : null, loading] as const;
}
