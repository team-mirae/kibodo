import { useKeyboard } from "@keybr/keyboard";
import { type Result } from "@keybr/result";
import { addKey, deleteKey, emulateLayout } from "@keybr/textinput-events";
import { useDocumentEvent, useTimeout, useWindowEvent } from "@keybr/widget";
import { memo, type ReactNode, useMemo, useReducer, useState } from "react";
import { PracticeView } from "./PracticeView.tsx";
import { LessonState } from "./state/lesson-state.ts";
import { type Progress } from "./state/progress.ts";

/** Owns the lesson state and turns keyboard events into lesson input. */
export const Controller = memo(function Controller({
  progress,
  onResult,
}: {
  readonly progress: Progress;
  readonly onResult: (result: Result) => void;
}): ReactNode {
  const lesson = useLessonState(progress, onResult);
  useWindowEvent("blur", lesson.handleResetLesson);
  useDocumentEvent("visibilitychange", lesson.handleResetLesson);
  return (
    <PracticeView
      progress={progress}
      state={lesson.state}
      lines={lesson.state.lines}
      onResetLesson={lesson.handleResetLesson}
      onKeyDown={lesson.handleKeyDown}
      onKeyUp={lesson.handleKeyUp}
      onInput={lesson.handleInput}
    />
  );
});

function useLessonState(
  progress: Progress,
  onResult: (result: Result) => void,
) {
  const keyboard = useKeyboard();
  const timeout = useTimeout();
  const [key, setKey] = useState(0); // Creates new LessonState instances.
  const [, forceUpdate] = useReducer((n: number) => n + 1, 0);
  // The callback changes once the results change, which is after a lesson.
  return useMemo(() => {
    const state = new LessonState(progress, (result) => {
      setKey((key) => key + 1);
      onResult(result);
    });
    const handleResetLesson = () => {
      state.resetLesson();
      state.depressedKeys = [];
      forceUpdate();
      timeout.cancel();
    };
    const { onKeyDown, onKeyUp, onInput } = emulateLayout(
      state.settings,
      keyboard,
      {
        onKeyDown: (event) => {
          state.depressedKeys = addKey(state.depressedKeys, event.code);
          forceUpdate();
        },
        onKeyUp: (event) => {
          state.depressedKeys = deleteKey(state.depressedKeys, event.code);
          forceUpdate();
        },
        onInput: (event) => {
          state.onInput(event);
          forceUpdate();
          timeout.schedule(handleResetLesson, 10000);
        },
      },
    );
    return {
      key,
      state,
      handleResetLesson,
      handleKeyDown: onKeyDown,
      handleKeyUp: onKeyUp,
      handleInput: onInput,
    };
  }, [progress, onResult, keyboard, timeout, key]);
}
