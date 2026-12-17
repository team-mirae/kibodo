import { Button, Card, classNames, Label } from "@keybr/kibodo-ui";
import { type ReactNode, useEffect, useId, useState } from "react";
import { useNavigate } from "react-router";
import { useAccount } from "./AccountProvider.tsx";
import {
  type Account,
  ApiError,
  register,
  signIn,
  suggestHandle,
} from "./api.ts";
import {
  checkHandle,
  HANDLE_MESSAGES,
  isTransientProblem,
  normalizeHandle,
} from "./handle.ts";
import * as styles from "./SignIn.module.less";
import { isWebAuthnSupported } from "./webauthn.ts";

/** Shown until the first suggestion arrives, or if it never does. */
const FALLBACK_PLACEHOLDER = "quiet-harbor";

export function SignInPage(): ReactNode {
  const { account, setAccount } = useAccount();
  const navigate = useNavigate();
  const [mode, setMode] = useState<"sign-in" | "create">("sign-in");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const supported = isWebAuthnSupported();
  const run = (
    action: () => Promise<Account>,
    onError: (err: Error) => string | null = () => null,
  ) => {
    setBusy(true);
    setError(null);
    action()
      .then((account) => {
        setAccount(account);
        navigate("/");
      })
      .catch((err: Error) => {
        setBusy(false);
        if (onError(err) == null) {
          setError(
            err.name === "NotAllowedError"
              ? "The request was cancelled or timed out."
              : err.message,
          );
        }
      });
  };
  return (
    <div className={styles.root}>
      <Card className={styles.card}>
        <Label>Account</Label>
        <h1 className={styles.title}>Keep your progress</h1>
        {account != null ? (
          <p className={styles.lead}>
            You are signed in as {account.name}. Your progress syncs between
            devices.
          </p>
        ) : (
          <>
            <p className={styles.lead}>
              No email and no password. Your account is a passkey or a hardware
              security key, used only to sync your progress between devices.
            </p>
            {mode === "sign-in" ? (
              <>
                <div className={styles.buttons}>
                  <Button
                    size="large"
                    disabled={busy || !supported}
                    onClick={() => {
                      run(() => signIn("client-device"));
                    }}
                  >
                    Sign in with a passkey
                  </Button>
                  <Button
                    size="large"
                    variant="ghost"
                    disabled={busy || !supported}
                    onClick={() => {
                      run(() => signIn("security-key"));
                    }}
                  >
                    Use a hardware security key
                  </Button>
                </div>
                <div className={styles.rule} />
                <div className={styles.create}>
                  <span>New here?</span>
                  <button
                    type="button"
                    className={styles.createLink}
                    disabled={busy || !supported}
                    onClick={() => {
                      setError(null);
                      setMode("create");
                    }}
                  >
                    Create an account with a passkey
                  </button>
                </div>
              </>
            ) : (
              <>
                <CreateAccountForm
                  busy={busy}
                  supported={supported}
                  onSubmit={(handle, onFieldError) => {
                    run(
                      () => register(handle),
                      (err) => {
                        const message = handleError(err);
                        onFieldError(message);
                        return message;
                      },
                    );
                  }}
                />
                <div className={styles.rule} />
                <div className={styles.create}>
                  <span>Have an account?</span>
                  <button
                    type="button"
                    className={styles.createLink}
                    disabled={busy}
                    onClick={() => {
                      setError(null);
                      setMode("sign-in");
                    }}
                  >
                    Sign in instead
                  </button>
                </div>
              </>
            )}
            {!supported && (
              <p className={styles.error}>
                This browser does not support passkeys.
              </p>
            )}
            {error != null && <p className={styles.error}>{error}</p>}
          </>
        )}
        <p className={styles.note}>
          Practicing without an account works fully; progress then stays in this
          browser.
        </p>
      </Card>
    </div>
  );
}

/** The message to show under the handle field, null if not about the handle. */
function handleError(err: Error): string | null {
  if (err instanceof ApiError) {
    switch (err.code) {
      case "handle-taken":
        return "That handle is taken.";
      case "invalid-handle":
        return err.message;
    }
  }
  return null;
}

export function CreateAccountForm({
  busy,
  supported,
  onSubmit,
}: {
  readonly busy: boolean;
  readonly supported: boolean;
  /** Called with the normalized handle, empty for a random one. */
  readonly onSubmit: (
    handle: string,
    onFieldError: (message: string | null) => void,
  ) => void;
}): ReactNode {
  const id = useId();
  const [value, setValue] = useState("");
  const [placeholder, setPlaceholder] = useState(FALLBACK_PLACEHOLDER);
  const [touched, setTouched] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [shuffling, setShuffling] = useState(false);
  useEffect(() => {
    let alive = true;
    suggestHandle().then(
      (handle) => {
        if (alive && handle != null) {
          setPlaceholder(handle);
        }
      },
      () => {},
    );
    return () => {
      alive = false;
    };
  }, []);
  const handle = normalizeHandle(value);
  const problem = handle !== "" ? checkHandle(handle) : null;
  const shown =
    problem != null && (touched || !isTransientProblem(problem))
      ? HANDLE_MESSAGES[problem]
      : serverError;
  const shuffle = () => {
    setShuffling(true);
    suggestHandle().then(
      (handle) => {
        setShuffling(false);
        if (handle != null) {
          setValue(handle);
          setServerError(null);
        }
      },
      () => {
        setShuffling(false);
      },
    );
  };
  return (
    <form
      className={styles.form}
      noValidate={true}
      onSubmit={(event) => {
        event.preventDefault();
        setTouched(true);
        if (problem == null && !busy && supported) {
          setServerError(null);
          onSubmit(handle, setServerError);
        }
      }}
    >
      <div className={styles.fieldHead}>
        <label htmlFor={`${id}-handle`} className={styles.fieldLabel}>
          Handle
        </label>
        <button
          type="button"
          className={styles.textButton}
          disabled={busy || shuffling}
          onClick={shuffle}
        >
          Shuffle
        </button>
      </div>
      <input
        id={`${id}-handle`}
        className={classNames(styles.input, shown != null && styles.invalid)}
        type="text"
        name="handle"
        value={value}
        placeholder={placeholder}
        autoComplete="off"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        disabled={busy}
        aria-invalid={shown != null}
        aria-describedby={`${id}-hint`}
        onChange={(event) => {
          setValue(event.target.value);
          setServerError(null);
        }}
        onBlur={() => {
          setTouched(true);
        }}
      />
      <p
        id={`${id}-hint`}
        className={shown != null ? styles.fieldError : styles.hint}
        aria-live="polite"
      >
        {shown ?? "Leave empty for a random one."}
      </p>
      <div className={styles.buttons}>
        <Button type="submit" size="large" disabled={busy || !supported}>
          Create account
        </Button>
      </div>
    </form>
  );
}
