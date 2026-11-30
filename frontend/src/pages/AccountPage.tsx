import { useState } from "react";
import type { FormEvent } from "react";
import { deleteUser, updatePassword } from "aws-amplify/auth";
import { apiFetch, ApiError } from "../lib/api";
import { authErrorMessage } from "../auth/authErrors";
import { MOCK } from "../dev/mock";

interface Props {
  email: string;
  /** Called once the account is gone: the app returns to the sign-in screen. */
  onDeleted: () => void;
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Account settings: change password, delete account.
export function AccountPage({ email, onDeleted }: Props) {
  return (
    <main className="page account-page">
      <header className="prefs-head">
        <p className="eyebrow">Account</p>
        <h1>Account settings</h1>
        <p className="muted">
          Signed in as <strong className="account-email">{email}</strong>
        </p>
      </header>

      <ChangePassword />
      <DeleteAccount email={email} onDeleted={onDeleted} />
    </main>
  );
}

function ChangePassword() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [formError, setFormError] = useState("");

  async function submit(e: FormEvent) {
    e.preventDefault();
    const found: Record<string, string> = {};
    if (!current) found.current = "Enter your current password.";
    if (next.length < 8) found.next = "Use at least 8 characters.";
    else if (next === current) found.next = "Choose a password different from your current one.";
    if (confirm !== next) found.confirm = "The passwords don't match.";
    setErrors(found);
    setFormError("");
    setDone(false);
    if (Object.keys(found).length > 0) return;

    setBusy(true);
    try {
      if (MOCK) await wait(600);
      else await updatePassword({ oldPassword: current, newPassword: next });
      setCurrent("");
      setNext("");
      setConfirm("");
      setDone(true);
    } catch (err) {
      const name = err instanceof Error ? err.name : "";
      // Cognito answers a wrong current password with NotAuthorizedException.
      if (name === "NotAuthorizedException") setErrors({ current: "That isn't your current password." });
      else if (name === "InvalidPasswordException") setErrors({ next: authErrorMessage(err) });
      else setFormError(authErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const field = (id: string, label: string, value: string, set: (v: string) => void, auto: string) => (
    <div className={`field${errors[id] ? " field-bad" : ""}`}>
      <label htmlFor={`pw-${id}`}>{label}</label>
      <input
        id={`pw-${id}`}
        type="password"
        value={value}
        autoComplete={auto}
        onChange={(e) => {
          set(e.target.value);
          setDone(false);
        }}
        aria-invalid={!!errors[id]}
        aria-describedby={errors[id] ? `pw-${id}-err` : undefined}
      />
      {errors[id] && (
        <p className="field-error" id={`pw-${id}-err`}>
          {errors[id]}
        </p>
      )}
    </div>
  );

  return (
    <section className="prefs-section" aria-labelledby="sec-password">
      <div className="prefs-label">
        <span className="prefs-num">01</span>
        <h2 id="sec-password">Password</h2>
        <p className="muted">You'll stay signed in on this device after changing it.</p>
      </div>

      <form className="prefs prefs-body account-form" onSubmit={submit} noValidate>
        {field("current", "Current password", current, setCurrent, "current-password")}
        {field("next", "New password", next, setNext, "new-password")}
        <p className="hint">At least 8 characters, with upper and lower case letters, a number and a symbol.</p>
        {field("confirm", "Confirm new password", confirm, setConfirm, "new-password")}
        {formError && <p className="error-text">{formError}</p>}
        {done && (
          <p className="notice notice-info" role="status">
            Password changed.
          </p>
        )}
        <div>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? "Changing…" : "Change password"}
          </button>
        </div>
      </form>
    </section>
  );
}

function DeleteAccount({ email, onDeleted }: { email: string; onDeleted: () => void }) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const matches = typed.trim().toLowerCase() === email.toLowerCase();

  // 1) The API deletes the profile and saved restaurants (our Lambda has no Cognito rights).
  // 2) Amplify deletes the Cognito user with the user's own token, which also signs out.
  // If step 1 fails, nothing is deleted and the user can try again.
  async function remove() {
    setBusy(true);
    setError("");
    try {
      await apiFetch("/account", { method: "DELETE" });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "We couldn't delete your data. Nothing was removed. Please try again.");
      setBusy(false);
      return;
    }
    try {
      if (MOCK) await wait(600);
      else await deleteUser();
    } catch (err) {
      console.error("Cognito deleteUser failed:", err instanceof Error ? err.name : err);
      setError(
        "Your saved data was deleted, but we couldn't close your sign-in account. Please try again, or sign out and back in first.",
      );
      setBusy(false);
      return;
    }
    onDeleted();
  }

  return (
    <section className="prefs-section danger-section" aria-labelledby="sec-delete">
      <div className="prefs-label">
        <span className="prefs-num">02</span>
        <h2 id="sec-delete">Delete account</h2>
        <p className="muted">This can't be undone.</p>
      </div>

      <div className="prefs-body">
        <p className="danger-text">
          Deleting your account removes your preferences, favorites and hidden restaurants, and your sign-in. You'd need to sign
          up again to use Dibs.
        </p>

        {!open ? (
          <div>
            <button type="button" className="btn btn-danger" onClick={() => setOpen(true)}>
              Delete my account…
            </button>
          </div>
        ) : (
          <div className="danger-confirm prefs">
            <div className="field">
              <label htmlFor="delete-confirm">
                Type your email, <strong>{email}</strong>, to confirm
              </label>
              <input
                id="delete-confirm"
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                autoComplete="off"
                spellCheck={false}
                autoFocus
              />
            </div>
            {error && <p className="error-text">{error}</p>}
            <div className="danger-actions">
              <button type="button" className="btn btn-danger" disabled={!matches || busy} onClick={remove}>
                {busy ? "Deleting…" : "Delete forever"}
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                disabled={busy}
                onClick={() => {
                  setOpen(false);
                  setTyped("");
                  setError("");
                }}
              >
                Keep my account
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
