import { afterEach, beforeEach, test } from "node:test";
import { act, fireEvent, render } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { deepEqual, equal, isNotNull, isNull, isTrue } from "rich-assert";
import { SignInPage } from "./SignInPage.tsx";

type Call = { method: string; url: string; body: unknown };

let originalFetch: typeof fetch;
let originalPkc: unknown;
let calls: Call[];
let suggestions: string[];
let registerResponse: { status: number; body: unknown };

beforeEach(() => {
  originalFetch = globalThis.fetch;
  originalPkc = (window as any).PublicKeyCredential;
  // Pretend that the browser supports passkeys.
  (window as any).PublicKeyCredential = function PublicKeyCredential() {};
  Object.defineProperty(navigator, "credentials", {
    value: {},
    configurable: true,
  });
  calls = [];
  suggestions = ["calm-otter", "brave-falcon", "lucky-heron"];
  registerResponse = { status: 500, body: { error: "Server error" } };
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method ?? "GET";
    const body = init?.body != null ? JSON.parse(String(init.body)) : null;
    calls.push({ method, url, body });
    const respond = (status: number, value: unknown) =>
      new Response(JSON.stringify(value), {
        status,
        headers: { "Content-Type": "application/json" },
      });
    switch (url) {
      case "/_/webauthn/handle-suggestion":
        return respond(200, { handle: suggestions.shift() });
      case "/_/webauthn/register/options":
        return respond(registerResponse.status, registerResponse.body);
      default:
        return respond(404, { error: "Not found" });
    }
  }) as typeof fetch;
});

afterEach(() => {
  globalThis.fetch = originalFetch;
  (window as any).PublicKeyCredential = originalPkc;
  delete (navigator as any).credentials;
});

function renderPage() {
  return render(
    <MemoryRouter>
      <SignInPage />
    </MemoryRouter>,
  );
}

async function openCreate() {
  const r = renderPage();
  await userEvent.click(r.getByText("Create an account with a passkey"));
  const input = r.getByLabelText("Handle") as HTMLInputElement;
  // The placeholder shows the first suggestion.
  await r.findByPlaceholderText("calm-otter");
  return { r, input };
}

test("signing in shows no handle field", () => {
  const r = renderPage();
  isNotNull(r.getByText("Sign in with a passkey"));
  isNotNull(r.getByText("Use a hardware security key"));
  isNull(r.queryByLabelText("Handle"));
  equal(calls.length, 0);
  r.unmount();
});

test("the create form", async () => {
  const { r, input } = await openCreate();
  equal(input.value, "");
  isNotNull(r.getByText("Leave empty for a random one."));
  isNull(r.queryByText("Sign in with a passkey"));
  await userEvent.click(r.getByText("Sign in instead"));
  isNotNull(r.getByText("Sign in with a passkey"));
  isNull(r.queryByLabelText("Handle"));
  r.unmount();
});

test("live validation", async () => {
  const { r, input } = await openCreate();
  // Too short while typing is not an error yet...
  await userEvent.type(input, "Ab");
  isNotNull(r.getByText("Leave empty for a random one."));
  equal(input.getAttribute("aria-invalid"), "false");
  // ...but it is after leaving the field.
  act(() => {
    input.blur();
  });
  isNotNull(r.getByText("Use at least 3 characters."));
  equal(input.getAttribute("aria-invalid"), "true");
  await userEvent.clear(input);
  await userEvent.type(input, "9lives");
  isNotNull(r.getByText("Start with a letter."));
  await userEvent.clear(input);
  await userEvent.type(input, "quiet harbor");
  isNotNull(r.getByText("Use only letters a–z, digits and hyphens."));
  await userEvent.clear(input);
  await userEvent.type(input, "quiet--harbor");
  isNotNull(r.getByText("Use single hyphens only."));
  await userEvent.clear(input);
  await userEvent.type(input, "  Quiet-Harbor ");
  isNotNull(r.getByText("Leave empty for a random one."));
  // An invalid handle is not submitted.
  await userEvent.clear(input);
  await userEvent.type(input, "x_y");
  await userEvent.click(r.getByText("Create account"));
  isTrue(!calls.some(({ url }) => url === "/_/webauthn/register/options"));
  r.unmount();
});

test("shuffle fills in another suggestion", async () => {
  const { r, input } = await openCreate();
  await userEvent.click(r.getByText("Shuffle"));
  await r.findByDisplayValue("brave-falcon");
  await userEvent.click(r.getByText("Shuffle"));
  await r.findByDisplayValue("lucky-heron");
  r.unmount();
});

test("a taken handle is shown under the field", async () => {
  registerResponse = { status: 409, body: { error: "handle-taken" } };
  const { r, input } = await openCreate();
  await userEvent.type(input, " Lucky-Otter ");
  await userEvent.click(r.getByText("Create account"));
  isNotNull(await r.findByText("That handle is taken."));
  equal(input.getAttribute("aria-invalid"), "true");
  const register = calls.find(
    ({ url }) => url === "/_/webauthn/register/options",
  )!;
  equal(register.method, "POST");
  deepEqual(register.body, { handle: "lucky-otter" });
  // Editing clears the error.
  await userEvent.type(input, "s");
  isNull(r.queryByText("That handle is taken."));
  r.unmount();
});

test("an invalid handle from the server is shown under the field", async () => {
  registerResponse = {
    status: 400,
    body: { error: "invalid-handle", message: "That handle is not allowed." },
  };
  const { r, input } = await openCreate();
  await userEvent.type(input, "some-handle");
  fireEvent.submit(input.form!);
  isNotNull(await r.findByText("That handle is not allowed."));
  r.unmount();
});

test("an empty handle asks for a random one", async () => {
  const { r } = await openCreate();
  await userEvent.click(r.getByText("Create account"));
  // Other errors are shown below the form, not under the field.
  isNotNull(await r.findByText("Server error"));
  isNotNull(r.getByText("Leave empty for a random one."));
  const register = calls.find(
    ({ url }) => url === "/_/webauthn/register/options",
  )!;
  deepEqual(register.body, {});
  r.unmount();
});
