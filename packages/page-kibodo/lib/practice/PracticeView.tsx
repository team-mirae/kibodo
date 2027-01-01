import { keyboardProps, type Layout, useKeyboard } from "@keybr/keyboard";
import {
  altShortcut,
  classNames,
  isApple,
  isAppleTouch,
  Kbd,
  Label,
  Segmented,
  Stat,
} from "@keybr/kibodo-ui";
import {
  ExcerptLesson,
  type LessonKey,
  lessonProps,
  Vocabulary,
} from "@keybr/lesson";
import { timeToSpeed, uiProps } from "@keybr/result";
import { useSettings } from "@keybr/settings";
import { isStrokeText, type LineList } from "@keybr/textinput";
import { type InputListener, TextEvents } from "@keybr/textinput-events";
import { type Focusable } from "@keybr/widget";
import { corpora } from "@kibodo/literature";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { useNavigate } from "react-router";
import { KeyboardView } from "../keyboard/KeyboardView.tsx";
import { inputsOf, kibodoProps, selectInput } from "../settings/props.ts";
import { formatNumber, formatSpeed, keySpeedLabel } from "../stats/speed.ts";
import { ComposeField, hasComposeField } from "./ComposeField.tsx";
import * as styles from "./Practice.module.less";
import { useSwitchShortcuts, vocabularies } from "./shortcuts.ts";
import { type LessonState } from "./state/lesson-state.ts";
import { type Progress } from "./state/progress.ts";
import { StrokeTextView } from "./StrokeTextView.tsx";
import { TextView } from "./TextView.tsx";
import { useComposing } from "./use-composing.ts";

const noOptions: readonly Vocabulary[] = [];

export function PracticeView({
  progress,
  state,
  lines,
  onResetLesson,
  onKeyDown,
  onKeyUp,
  onInput,
}: {
  readonly progress: Progress;
  readonly state: LessonState;
  readonly lines: LineList;
  readonly onResetLesson: () => void;
} & InputListener): ReactNode {
  const { settings, updateSettings } = useSettings();
  const keyboard = useKeyboard();
  const navigate = useNavigate();
  const focusRef = useRef<Focusable>(null);
  const [focused, setFocused] = useState(false);
  const vocabulary = settings.get(lessonProps.vocabulary);
  const switchVocabulary = useCallback(
    (next: Vocabulary) => {
      if (next !== settings.get(lessonProps.vocabulary)) {
        updateSettings(settings.set(lessonProps.vocabulary, next));
      }
    },
    [settings, updateSettings],
  );
  const corpus = settings.get(lessonProps.corpus);
  const switchCorpus = useCallback(
    (next: string) => {
      if (next !== settings.get(lessonProps.corpus)) {
        updateSettings(settings.set(lessonProps.corpus, next));
      }
    },
    [settings, updateSettings],
  );
  const input = settings.get(keyboardProps.layout);
  const inputs = inputsOf(settings.get(keyboardProps.language));
  const strokes = inputs.length > 0;
  const switchInput = useCallback(
    (next: Layout) => {
      if (next !== settings.get(keyboardProps.layout)) {
        updateSettings(selectInput(settings, next));
      }
    },
    [settings, updateSettings],
  );
  const showVocabularyHints = useSwitchShortcuts(
    strokes ? noOptions : vocabularies,
    switchVocabulary,
  );
  const showInputHints = useSwitchShortcuts(inputs, switchInput);
  const composing = useComposing() && strokes;
  useEffect(() => {
    // On iPadOS, a focus that does not come from a tap does not start text
    // input, so the first key typed on a hardware keyboard is lost. Wait for
    // the tap there instead, as keybr.com does everywhere.
    if (!isAppleTouch()) {
      focusRef.current?.focus();
    }
  }, [state]);
  useEffect(() => {
    const apple = isApple();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.code === "Escape") {
        event.preventDefault();
        onResetLesson();
      } else if (
        event.key === "," &&
        (apple ? event.metaKey : event.ctrlKey) &&
        !event.altKey
      ) {
        event.preventDefault();
        navigate("/settings");
      }
    };
    window.addEventListener("keydown", handleKeyDown, true);
    return () => {
      window.removeEventListener("keydown", handleKeyDown, true);
    };
  }, [onResetLesson, navigate]);

  const unit = settings.get(uiProps.speedUnit);
  const last = progress.results.at(-1) ?? null;
  const keys = [...state.lessonKeys];
  const included = new Set(
    keys.filter((key) => key.isIncluded).map((key) => key.letter.codePoint),
  );
  const focus = keys.find((key) => key.isFocused) ?? null;
  const { text } = state.textInput;
  const next = state.suffix[0] ?? null;
  const excerpt =
    state.lesson instanceof ExcerptLesson ? state.lesson.current : null;

  return (
    <div className={styles.root}>
      <div className={styles.strip}>
        <Stat
          label="Speed"
          value={last != null ? formatSpeed(unit.speed(last)) : "–"}
          unit={unit.id}
        />
        <Stat
          label="Accuracy"
          value={last != null ? formatNumber(last.accuracy * 100, 1) : "–"}
          unit="%"
        />
        <Stat
          label="Score"
          value={last != null ? formatNumber(Math.round(last.score)) : "–"}
        />
        <div className={styles.spacer} />
        <div className={styles.stripEnd}>
          {!strokes && vocabulary === Vocabulary.LITERATURE ? (
            <CorpusStrip value={corpus} onChange={switchCorpus} />
          ) : (
            <KeyStrip keys={keys} hidden={excerpt != null} />
          )}
          {strokes ? (
            <Segmented
              label="Input method"
              compact={true}
              showHints={showInputHints}
              value={input}
              onChange={switchInput}
              options={inputs.map((value, i) => ({
                value,
                label: value.name,
                hint: altShortcut(String(i + 1)),
              }))}
            />
          ) : (
            <Segmented
              label="Vocabulary"
              compact={true}
              showHints={showVocabularyHints}
              value={vocabulary}
              onChange={switchVocabulary}
              options={vocabularies.map((value, i) => ({
                value,
                label: value.id,
                hint: altShortcut(String(i + 1)),
              }))}
            />
          )}
        </div>
      </div>
      <div
        className={styles.stage}
        onClick={() => {
          focusRef.current?.focus();
        }}
      >
        <TextEvents
          focusRef={focusRef}
          onFocus={() => {
            setFocused(true);
          }}
          onBlur={() => {
            setFocused(false);
          }}
          onKeyDown={onKeyDown}
          onKeyUp={onKeyUp}
          onInput={onInput}
        />
        <div className={styles.textBox}>
          {isStrokeText(text) ? (
            <StrokeTextView
              text={text}
              units={state.textInput.units}
              lang={input.language.id}
              focused={focused}
              compose={
                hasComposeField(input) ? (
                  <ComposeField layout={input} textInput={state.textInput} />
                ) : null
              }
            />
          ) : (
            <TextView lines={lines} focused={focused} />
          )}
          {!focused && (
            <div className={styles.overlay}>
              {isAppleTouch()
                ? "Tap here to start typing"
                : "Click here to keep typing"}
            </div>
          )}
          {composing && (
            <div className={styles.caption} role="status">
              Your input method is on. Switch it to English, kibodo composes the
              characters itself.
            </div>
          )}
          {excerpt != null && (
            <div className={styles.caption}>
              {vocabulary === Vocabulary.CODE
                ? `bada · ${excerpt.source}`
                : excerpt.source}
            </div>
          )}
        </div>
        <div className={styles.keyboard}>
          <KeyboardView
            keyboard={keyboard}
            next={focused ? next : null}
            included={excerpt == null ? included : null}
            noRightShift={settings.get(keyboardProps.noRightShift)}
            kana={settings.get(kibodoProps.kana)}
            fingerZones={settings.get(kibodoProps.fingerZones)}
          />
        </div>
        <div className={styles.footer}>
          <span>
            <Kbd>Esc</Kbd> restart
          </span>
          <span>
            <Kbd>{isApple() ? "⌘ ," : "Ctrl+,"}</Kbd> settings
          </span>
          {focus != null && (
            <span>
              Focus key: <b className={styles.focus}>{focus.letter.label}</b>
              {" · "}
              {focus.timeToType != null
                ? keySpeedLabel(timeToSpeed(focus.timeToType))
                : "no data yet"}
              , needs {formatNumber(settings.get(lessonProps.targetSpeed))}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Replaces the keys strip in literature mode: one option per corpus,
 * scrolling sideways once there are more than fit.
 */
function CorpusStrip({
  value,
  onChange,
}: {
  readonly value: string;
  readonly onChange: (value: string) => void;
}): ReactNode {
  return (
    <div className={styles.corpora}>
      <Segmented
        label="Literature"
        compact={true}
        value={value}
        onChange={onChange}
        options={corpora.map((corpus) => ({
          value: corpus.id,
          label: corpus.title,
        }))}
      />
    </div>
  );
}

function KeyStrip({
  keys,
  hidden,
}: {
  readonly keys: readonly LessonKey[];
  readonly hidden: boolean;
}): ReactNode {
  // Hidden rather than removed, so the strip keeps its height and the
  // vocabulary switch below stays put when switching to code.
  return (
    <div
      className={classNames(styles.keys, hidden && styles.keysHidden)}
      aria-hidden={hidden || undefined}
    >
      <Label className={styles.keysLabel}>Keys</Label>
      {keys.map((key) => (
        <span
          key={key.letter.codePoint}
          className={classNames(
            styles.keyChip,
            key.isIncluded && styles.keyIncluded,
            key.isFocused && styles.keyFocused,
          )}
        >
          {key.letter.label.toLowerCase()}
        </span>
      ))}
    </div>
  );
}
