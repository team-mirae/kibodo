import { loadContent } from "@keybr/content-books";
import { loadWordList } from "@keybr/content-words";
import { catchError } from "@keybr/debug";
import { KeyboardOptions, Language, useKeyboard } from "@keybr/keyboard";
import {
  BooksLesson,
  CodeLesson,
  CustomTextLesson,
  type Excerpt,
  ExcerptLesson,
  GuidedLesson,
  type Lesson,
  lessonProps,
  LessonType,
  NumbersLesson,
  StrokeLesson,
  Vocabulary,
  WordListLesson,
} from "@keybr/lesson";
import { LoadingProgress } from "@keybr/pages-shared";
import { type PhoneticModel } from "@keybr/phonetic-model";
import { PhoneticModelLoader } from "@keybr/phonetic-model-loader";
import { TextType } from "@keybr/result";
import { useSettings } from "@keybr/settings";
import { type ReactNode, useEffect, useState } from "react";

export function LessonLoader({
  children,
  fallback = <LoadingProgress />,
}: {
  readonly children: (result: Lesson) => ReactNode;
  readonly fallback?: ReactNode;
}): ReactNode {
  const { settings } = useSettings();
  const lessonType = settings.get(lessonProps.type);
  const { language, layout } = KeyboardOptions.from(settings);
  if (language === Language.JA || language === Language.KO) {
    return (
      <StrokeLoader key={layout.id} fallback={fallback}>
        {children}
      </StrokeLoader>
    );
  }
  return (
    <PhoneticModelLoader language={language}>
      {(model) => (
        <Loader key={lessonType.id} model={model} fallback={fallback}>
          {children}
        </Loader>
      )}
    </PhoneticModelLoader>
  );
}

/** Japanese and Korean have no phonetic model, only words. */
function StrokeLoader({
  children,
  fallback,
}: {
  readonly children: (result: Lesson) => ReactNode;
  readonly fallback?: ReactNode;
}): ReactNode {
  const { settings } = useSettings();
  const keyboard = useKeyboard();
  const [result, setResult] = useState<Lesson | null>(null);

  useEffect(() => {
    let didCancel = false;

    const load = async (): Promise<void> => {
      const { loadStrokeVocabulary } = await import(
        /* webpackChunkName: "cjk" */ "@kibodo/cjk"
      );
      const vocabulary = await loadStrokeVocabulary(keyboard);
      if (!didCancel) {
        setResult(new StrokeLesson(settings, keyboard, vocabulary));
      }
    };

    load().catch(catchError);

    return () => {
      didCancel = true;
    };
  }, [settings, keyboard]);

  return result == null ? fallback : children(result);
}

function Loader({
  model,
  children,
  fallback,
}: {
  readonly model: PhoneticModel;
  readonly children: (result: Lesson) => ReactNode;
  readonly fallback?: ReactNode;
}): ReactNode {
  const result = useLoader(model);
  if (result == null) {
    return fallback;
  } else {
    return children(result);
  }
}

function useLoader(model: PhoneticModel): Lesson | null {
  const { settings } = useSettings();
  const keyboard = useKeyboard();
  const [result, setResult] = useState<Lesson | null>(null);

  useEffect(() => {
    let didCancel = false;

    const load = async (): Promise<void> => {
      switch (settings.get(lessonProps.type)) {
        case LessonType.GUIDED: {
          if (settings.get(lessonProps.vocabulary) === Vocabulary.CODE) {
            const excerpts = await loadCodeExcerpts();
            if (!didCancel) {
              setResult(new ExcerptLesson(settings, keyboard, model, excerpts));
            }
            break;
          }
          if (settings.get(lessonProps.vocabulary) === Vocabulary.LITERATURE) {
            const excerpts = await loadLiteratureExcerpts(
              settings.get(lessonProps.corpus),
            );
            if (!didCancel) {
              setResult(
                new ExcerptLesson(
                  settings,
                  keyboard,
                  model,
                  excerpts,
                  TextType.NATURAL,
                ),
              );
            }
            break;
          }
          const { language } = KeyboardOptions.from(settings);
          const wordList = await loadWordList(language, {
            classic:
              settings.get(lessonProps.vocabulary) === Vocabulary.CLASSIC,
          });
          if (!didCancel) {
            setResult(new GuidedLesson(settings, keyboard, model, wordList));
          }
          break;
        }
        case LessonType.WORDLIST: {
          const { language } = KeyboardOptions.from(settings);
          const wordList = await loadWordList(language, {
            classic:
              settings.get(lessonProps.vocabulary) === Vocabulary.CLASSIC,
          });
          if (!didCancel) {
            setResult(new WordListLesson(settings, keyboard, model, wordList));
          }
          break;
        }
        case LessonType.BOOKS: {
          const book = settings.get(lessonProps.books.book);
          const content = await loadContent(book);
          if (!didCancel) {
            setResult(
              new BooksLesson(settings, keyboard, model, { book, content }),
            );
          }
          break;
        }
        case LessonType.CUSTOM: {
          if (!didCancel) {
            setResult(new CustomTextLesson(settings, keyboard, model));
          }
          break;
        }
        case LessonType.CODE: {
          if (!didCancel) {
            setResult(new CodeLesson(settings, keyboard, model));
          }
          break;
        }
        case LessonType.NUMBERS: {
          if (!didCancel) {
            setResult(new NumbersLesson(settings, keyboard, model));
          }
          break;
        }
        default:
          throw new Error();
      }
    };

    load().catch(catchError);

    return () => {
      didCancel = true;
    };
  }, [settings, keyboard, model]);

  return result;
}

/** Loads the source code excerpts for the "code" vocabulary. */
export async function loadCodeExcerpts(): Promise<readonly Excerpt[]> {
  const { codeExcerpts, toTypingText } = await import(
    /* webpackChunkName: "code-excerpts" */ "@kibodo/code"
  );
  return codeExcerpts().map((excerpt) => ({
    text: toTypingText(excerpt),
    source: `${excerpt.path}:${excerpt.startLine}`,
  }));
}

/** Loads the passages of a literature corpus, captioned by section. */
export async function loadLiteratureExcerpts(
  corpusId: string,
): Promise<readonly Excerpt[]> {
  const { loadCorpus, passageCaption } = await import(
    /* webpackChunkName: "literature" */ "@kibodo/literature"
  );
  const corpus = await loadCorpus(corpusId);
  return corpus.passages.map((passage) => ({
    text: passage.text,
    source: passageCaption(passage),
  }));
}
