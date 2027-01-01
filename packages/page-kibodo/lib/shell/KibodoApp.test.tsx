import { afterEach, beforeEach, test } from "node:test";
import { FakeIntlProvider } from "@keybr/intl";
import { PageDataContext } from "@keybr/pages-shared";
import { FakePhoneticModel } from "@keybr/phonetic-model";
import { PhoneticModelLoader } from "@keybr/phonetic-model-loader";
import { fireEvent, render, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { equal, isNotNull, isNull, isTrue } from "rich-assert";
import { KibodoApp } from "./KibodoApp.tsx";

let originalFetch: typeof fetch;
const requests: string[] = [];

beforeEach(() => {
  PhoneticModelLoader.loader = FakePhoneticModel.loader;
  originalFetch = globalThis.fetch;
  requests.length = 0;
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    requests.push(String(input));
    return new Response(JSON.stringify({ user: null }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }) as typeof fetch;
  localStorage.clear();
});

afterEach(() => {
  globalThis.fetch = originalFetch;
});

function renderAt(path: string) {
  return render(
    <PageDataContext.Provider
      value={{
        base: "https://kibodo.example/",
        locale: "en",
        user: null,
        publicUser: { id: null, name: "Anonymous", imageUrl: null },
        settings: null,
      }}
    >
      <FakeIntlProvider>
        <MemoryRouter initialEntries={[path]}>
          <KibodoApp />
        </MemoryRouter>
      </FakeIntlProvider>
    </PageDataContext.Provider>,
  );
}

test("practice", async () => {
  const r = renderAt("/");
  isNotNull(await r.findByText("Speed"));
  isNotNull(r.getByRole("radiogroup", { name: "Vocabulary" }));
  equal(r.container.querySelectorAll("[data-key]").length, 69);
  isNotNull(r.getByText("HHKB JP · CPM"));
  isNotNull(r.getByText("Sign in with passkey"));
  isTrue(requests.includes("/_/whoami"));
  r.unmount();
});

test("switch between languages without changing the interface", async () => {
  const r = renderAt("/");
  isNotNull(await r.findByText("Speed"));
  const options = [
    ...r
      .getByRole("radiogroup", { name: "Practice language" })
      .querySelectorAll("button"),
  ];
  equal(options.map((el) => el.textContent).join("|"), "ABC|가|かな");

  fireEvent.click(r.getByRole("radio", { name: "Japanese" }));
  isNotNull(await r.findByRole("radio", { name: "Romaji" }));
  isTrue(r.container.querySelectorAll("ruby").length > 0);
  isNull(r.queryByRole("radiogroup", { name: "Vocabulary" }));
  isNotNull(r.getByText("Speed"));

  fireEvent.click(r.getByRole("radio", { name: "Romaji" }));
  await waitFor(() => {
    equal(
      r.container.querySelector("[data-key=Minus] [lang=ja]")?.textContent,
      "ー",
    );
    isNull(r.container.querySelector("[data-key=KeyA] [lang=ja]"));
  });

  fireEvent.click(r.getByRole("radio", { name: "Korean" }));
  isNotNull(await r.findByRole("radio", { name: "3-set unshifted" }));
  equal(
    r.container.querySelector("[data-key=KeyA] [lang=ko]")!.textContent,
    "ㅁ",
  );
  isNotNull(r.getByText("Accuracy"));

  fireEvent.click(r.getByRole("radio", { name: "English" }));
  isNotNull(await r.findByRole("radiogroup", { name: "Vocabulary" }));
  r.unmount();
});

test("progress without lessons shows Ctrl the cat", async () => {
  const r = renderAt("/progress");
  isNotNull(await r.findByText("No lessons yet"));
  isNotNull(r.getByRole("img", { name: "Ctrl the cat" }));
  r.unmount();
});

test("unknown pages show Ctrl the cat", async () => {
  const r = renderAt("/nope");
  isNotNull(await r.findByText("Not found"));
  isNotNull(r.getByRole("img", { name: "Ctrl the cat" }));
  isNotNull(r.getByRole("link", { name: "Back to practice" }));
  r.unmount();
});

test("the top bar shows the Ctrl A mark", async () => {
  const r = renderAt("/about");
  const home = await r.findByRole("link", { name: "kibodo" });
  isNotNull(home.querySelector("svg"));
  r.unmount();
});

test("settings", async () => {
  const r = renderAt("/settings");
  isNotNull(await r.findByText("Never use right Shift"));
  isNotNull(r.getByText("Finger zones"));
  isNotNull(
    r.getByText(
      /We do not recommend same key-same finger\. JIS layouts are different from US-ANSI\./,
    ),
  );
  equal(
    r
      .getByRole("switch", { name: "Finger zones" })
      .getAttribute("aria-checked"),
    "false",
  );
  equal(
    r
      .getByRole("switch", { name: "Never use right Shift" })
      .getAttribute("aria-checked"),
    "true",
  );
  r.unmount();
});

test("sign in", async () => {
  const r = renderAt("/sign-in");
  isNotNull(await r.findByText("Keep your progress"));
  isNotNull(r.getByText("Create an account with a passkey"));
  r.unmount();
});

test("about", async () => {
  const r = renderAt("/about");
  isNotNull(await r.findByText("Touch typing for HHKB JIS purists."));
  isNotNull(r.getByText("Changes from keybr.com"));
  r.unmount();
});
