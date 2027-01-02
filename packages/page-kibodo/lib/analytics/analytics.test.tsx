import { afterEach, beforeEach, test } from "node:test";
import { fakeAdapter, Recorder } from "@fastr/fetch";
import { FakeIntlProvider } from "@keybr/intl";
import { PageDataContext } from "@keybr/pages-shared";
import { fireEvent, render, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { deepEqual, equal, isNotNull, isNull } from "rich-assert";
import { KibodoApp } from "../shell/KibodoApp.tsx";
import { beforeSend } from "./AnalyticsProvider.tsx";

type Call = { url: string; method: string; init: RequestInit | undefined };

let originalFetch: typeof fetch;
let calls: Call[] = [];
let user: unknown = null;
let settings: unknown = {};
let settingsStatus = 200;
let puts = new Recorder();

beforeEach(() => {
  originalFetch = globalThis.fetch;
  calls = [];
  user = null;
  settings = {};
  settingsStatus = 200;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method ?? "GET";
    calls.push({ url, method, init });
    const sync = url.endsWith("/_/sync/settings") && method === "GET";
    return new Response(JSON.stringify(sync ? settings : { user }), {
      status: sync ? settingsStatus : 200,
      headers: { "Content-Type": "application/json" },
    });
  }) as typeof fetch;
  localStorage.clear();
  puts = new Recorder();
  fakeAdapter.reset();
  fakeAdapter.on.PUT("/_/sync/settings").replyWith("", { status: 204 }, puts);
  Element.prototype.scrollIntoView ??= () => {};
});

afterEach(() => {
  globalThis.fetch = originalFetch;
  fakeAdapter.reset();
});

const visits = () => calls.filter(({ url }) => url === "/_/visit");
function renderAt(path: string, analyticsConsent = false) {
  return render(
    <PageDataContext.Provider
      value={{
        base: "https://kibodo.example/",
        locale: "en",
        user: null,
        publicUser: { id: null, name: "Anonymous", imageUrl: null },
        settings: null,
        analyticsConsent,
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

test("opt out from the notice", async () => {
  const r = renderAt("/about");
  const button = await r.findByRole("button", { name: "Opt out" });
  isNotNull(r.getByRole("link", { name: "register with a passkey" }));
  deepEqual(beforeSend({ url: "/" }), { url: "/" });

  fireEvent.click(button);
  isNull(r.queryByRole("button", { name: "Opt out" }));
  isNull(beforeSend({ url: "/" }));
  isNotNull(r.getByText("You opted out."));
  equal(visits().length, 0); // This page was already counted.

  fireEvent.click(r.getByRole("link", { name: "Settings" }));
  await waitFor(() => {
    equal(visits().length, 1);
  });
  const { init } = visits()[0];
  equal(init?.credentials, "omit");
  equal(init?.referrerPolicy, "no-referrer");
  equal(init?.body, undefined);
  r.unmount();

  const again = renderAt("/about");
  isNotNull(await again.findByText("You opted out."));
  isNull(again.queryByRole("button", { name: "Opt out" }));
  equal(visits().length, 2);
  again.unmount();
});

test("dismissing the notice does not opt out", async () => {
  const r = renderAt("/about");
  fireEvent.click(await r.findByRole("button", { name: "Dismiss" }));
  r.unmount();
  const again = renderAt("/about");
  isNotNull(await again.findByText("On. Switch off to opt out."));
  isNull(again.queryByRole("button", { name: "Opt out" }));
  isNotNull(beforeSend({ url: "/" }));
  equal(visits().length, 0);
  again.unmount();
});

test("the opt-out of the account applies and outlives signing out", async () => {
  user = { id: "abc", name: "quiet-harbor" };
  settings = { "kibodo.analytics": false };
  const r = renderAt("/about");
  isNotNull(await r.findByText("You opted out."));
  r.unmount();
  user = null;
  const out = renderAt("/about");
  isNotNull(await out.findByText("You opted out."));
  out.unmount();
});

test("an earlier opt-out is saved to the account", async () => {
  localStorage.setItem("kibodo.analytics", "off");
  user = { id: "abc", name: "quiet-harbor" };
  settings = { "kibodo.kana": false };
  const r = renderAt("/about");
  isNotNull(await r.findByText("You opted out."));
  await waitFor(() => {
    equal(puts.requestCount, 1);
  });
  const body = JSON.parse(String(puts.request?.body));
  equal(body["kibodo.analytics"], false);
  equal(body["kibodo.kana"], false);
  r.unmount();
});

test("do not overwrite account settings that failed to load", async () => {
  localStorage.setItem("kibodo.analytics", "off");
  user = { id: "abc", name: "quiet-harbor" };
  settingsStatus = 502;
  const r = renderAt("/about");
  isNotNull(await r.findByText("You opted out."));
  equal(puts.requestCount, 0);
  r.unmount();
});

test("ask first where consent is needed", async () => {
  const r = renderAt("/about", true);
  isNotNull(await r.findByText("Off until you allow it."));
  isNull(r.queryByRole("button", { name: "Opt out" }));
  isNull(beforeSend({ url: "/" }));
  equal(visits().length, 1);
  equal(localStorage.getItem("kibodo.analytics"), null);

  fireEvent.click(r.getByRole("button", { name: "Allow" }));
  isNotNull(r.getByText("On. Switch off to opt out."));
  isNull(r.queryByRole("button", { name: "Allow" }));
  isNotNull(beforeSend({ url: "/" }));
  r.unmount();

  const again = renderAt("/about", true);
  isNotNull(await again.findByText("On. Switch off to opt out."));
  isNull(again.queryByRole("button", { name: "Allow" }));
  again.unmount();
});

test("decline where consent is needed", async () => {
  const r = renderAt("/about", true);
  fireEvent.click(await r.findByRole("button", { name: "Decline" }));
  isNotNull(r.getByText("You opted out."));
  isNull(r.queryByRole("button", { name: "Decline" }));
  isNull(beforeSend({ url: "/" }));
  r.unmount();
});

test("a lack of consent is not saved to the account as an opt-out", async () => {
  user = { id: "abc", name: "quiet-harbor" };
  settings = { "kibodo.kana": false };
  const r = renderAt("/about", true);
  isNotNull(await r.findByText("Off until you allow it."));
  equal(puts.requestCount, 0);
  r.unmount();
});

test("the consent of the account applies", async () => {
  user = { id: "abc", name: "quiet-harbor" };
  settings = { "kibodo.analytics": true };
  const r = renderAt("/about", true);
  isNotNull(await r.findByText("On. Switch off to opt out."));
  isNull(r.queryByRole("button", { name: "Allow" }));
  r.unmount();
});
