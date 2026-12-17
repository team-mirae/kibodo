import { test } from "node:test";
import { KeyboardContext, Layout, loadKeyboard } from "@keybr/keyboard";
import { ExcerptLesson, lessonProps, Vocabulary } from "@keybr/lesson";
import { FakePhoneticModel, type PhoneticModel } from "@keybr/phonetic-model";
import { PhoneticModelLoader } from "@keybr/phonetic-model-loader";
import { FakeSettingsContext, Settings } from "@keybr/settings";
import { render } from "@testing-library/react";
import { equal, includes, isFalse, isTrue } from "rich-assert";
import { LessonLoader, loadCodeExcerpts } from "./LessonLoader.tsx";

test("load", async () => {
  PhoneticModelLoader.loader = FakePhoneticModel.loader;
  const keyboard = loadKeyboard(Layout.EN_US);

  const r = render(
    <FakeSettingsContext initialSettings={new Settings()}>
      <KeyboardContext.Provider value={keyboard}>
        <LessonLoader>
          {({ model }) => <TestChild model={model} />}
        </LessonLoader>
      </KeyboardContext.Provider>
    </FakeSettingsContext>,
  );

  includes((await r.findByTitle("letters")).textContent!, "ABCDEFGHIJ");

  r.unmount();
});

function TestChild({ model }: { model: PhoneticModel }) {
  return <span title="letters">{model.letters.map(String).join("")}</span>;
}

test("the code vocabulary loads source code excerpts", async () => {
  PhoneticModelLoader.loader = FakePhoneticModel.loader;
  const keyboard = loadKeyboard(Layout.EN_US);

  const r = render(
    <FakeSettingsContext
      initialSettings={new Settings().set(
        lessonProps.vocabulary,
        Vocabulary.CODE,
      )}
    >
      <KeyboardContext.Provider value={keyboard}>
        <LessonLoader>
          {(lesson) => (
            <span title="lesson">
              {lesson instanceof ExcerptLesson
                ? `excerpts:${lesson.excerpts.length > 0}`
                : "words"}
            </span>
          )}
        </LessonLoader>
      </KeyboardContext.Provider>
    </FakeSettingsContext>,
  );

  equal((await r.findByTitle("lesson")).textContent, "excerpts:true");

  r.unmount();
});

test("code excerpts are single lines with a source", async () => {
  const excerpts = await loadCodeExcerpts();
  isTrue(excerpts.length > 0);
  for (const { text, source } of excerpts) {
    isFalse(text.includes("\n"));
    isTrue(/:\d+$/.test(source));
  }
});
