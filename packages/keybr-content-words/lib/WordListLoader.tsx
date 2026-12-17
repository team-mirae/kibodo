import { type WordList } from "@keybr/content";
import { catchError } from "@keybr/debug";
import { type Language } from "@keybr/keyboard";
import { type ReactNode, useEffect, useState } from "react";
import { loadWordList } from "./load.ts";

export function WordListLoader({
  language,
  classic = false,
  children,
  fallback,
}: {
  readonly language: Language;
  readonly classic?: boolean;
  readonly children: (result: WordList) => ReactNode;
  readonly fallback?: ReactNode;
}): ReactNode {
  return (
    <Loader
      key={`${language.id}/${classic}`}
      language={language}
      classic={classic}
      fallback={fallback}
    >
      {children}
    </Loader>
  );
}

function Loader({
  language,
  classic,
  children,
  fallback,
}: {
  readonly language: Language;
  readonly classic: boolean;
  readonly children: (result: WordList) => ReactNode;
  readonly fallback?: ReactNode;
}): ReactNode {
  const result = useLoader(language, classic);
  if (result == null) {
    return fallback;
  } else {
    return children(result);
  }
}

function useLoader(language: Language, classic: boolean): WordList | null {
  const [wordList, setWordList] = useState<WordList | null>(null);

  useEffect(() => {
    let didCancel = false;

    loadWordList(language, { classic })
      .then((wordList) => {
        if (!didCancel) {
          setWordList(wordList);
        }
      })
      .catch(catchError);

    return () => {
      didCancel = true;
    };
  }, [language, classic]);

  return wordList;
}
