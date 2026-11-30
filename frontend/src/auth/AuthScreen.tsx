import { useState } from "react";
import type { FormEvent } from "react";
import {
  signIn,
  signUp,
  confirmSignUp,
  resendSignUpCode,
  resetPassword,
  confirmResetPassword,
} from "aws-amplify/auth";
import { authErrorMessage } from "./authErrors";
import { DibsAnimation } from "../components/DibsAnimation";

// The five screens this component can show.
type Mode = "signIn" | "signUp" | "confirm" | "forgot" | "reset";

const TITLES: Record<Mode, string> = {
  signIn: "Welcome back",
  signUp: "Create your account",
  confirm: "Check your email",
  forgot: "Reset your password",
  reset: "Choose a new password",
};

interface Props {
  onSignedIn: () => void;
}

export function AuthScreen({ onSignedIn }: Props) {
  const [mode, setMode] = useState<Mode>("signIn");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);

  function goTo(next: Mode, message = "") {
    setMode(next);
    setError("");
    setInfo(message);
    setCode("");
  }

  // Runs one auth action with the shared busy / error handling.
  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (err) {
      if (err instanceof Error && err.name === "UserNotConfirmedException") {
        await sendNewCode();
      } else {
        setError(authErrorMessage(err));
      }
    } finally {
      setBusy(false);
    }
  }

  async function sendNewCode() {
    await resendSignUpCode({ username: email });
    goTo("confirm", `We sent a new code to ${email}.`);
  }

  async function doSignIn() {
    const result = await signIn({ username: email, password });
    if (result.isSignedIn) {
      onSignedIn();
    } else if (result.nextStep.signInStep === "CONFIRM_SIGN_UP") {
      await sendNewCode();
    } else {
      setError("This account needs a step the app doesn't support yet. Contact the team.");
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();

    switch (mode) {
      case "signIn":
        return run(doSignIn);

      case "signUp":
        return run(async () => {
          const result = await signUp({
            username: email,
            password,
            options: { userAttributes: { email } },
          });
          if (result.nextStep.signUpStep === "CONFIRM_SIGN_UP") {
            goTo("confirm", `We sent a 6-digit code to ${email}.`);
          } else {
            await doSignIn();
          }
        });

      case "confirm":
        return run(async () => {
          await confirmSignUp({ username: email, confirmationCode: code.trim() });
          // We still have the password from the form, so sign straight in.
          if (password) {
            await doSignIn();
          } else {
            goTo("signIn", "Email verified. Please sign in.");
          }
        });

      case "forgot":
        return run(async () => {
          await resetPassword({ username: email });
          setPassword("");
          goTo("reset", `If ${email} has an account, we sent it a code.`);
        });

      case "reset":
        return run(async () => {
          await confirmResetPassword({
            username: email,
            confirmationCode: code.trim(),
            newPassword: password,
          });
          await doSignIn();
        });
    }
  }

  const showEmail = mode === "signIn" || mode === "signUp" || mode === "forgot";
  const showCode = mode === "confirm" || mode === "reset";
  const showPassword = mode === "signIn" || mode === "signUp" || mode === "reset";
  const newPassword = mode === "signUp" || mode === "reset";

  const buttonText: Record<Mode, string> = {
    signIn: "Sign in",
    signUp: "Create account",
    confirm: "Verify email",
    forgot: "Send code",
    reset: "Save password",
  };

  return (
    <main className="auth">
      <section className="auth-stage">
        <h1 className="sr-only">Dibs</h1>
        <DibsAnimation width={340} label="Dibs" shine="var(--wine)" />
        <p className="auth-tagline">Call dibs on your next table.</p>
        <p className="auth-foot">Restaurant picks from your own taste profile. Data from Google Maps.</p>
      </section>

      <section className="auth-panel">
        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          <h2 className="auth-title">{TITLES[mode]}</h2>

          {info && <p className="notice notice-info">{info}</p>}
          {error && (
            <p className="notice notice-error" role="alert">
              {error}
            </p>
          )}

          {showEmail && (
            <label className="field">
              <span>Email</span>
              <input
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </label>
          )}

          {showCode && (
            <label className="field">
              <span>Code from your email</span>
              <input
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                required
              />
            </label>
          )}

          {showPassword && (
            <label className="field">
              <span>{mode === "reset" ? "New password" : "Password"}</span>
              <input
                type="password"
                autoComplete={newPassword ? "new-password" : "current-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              {newPassword && (
                <small className="hint">
                  At least 8 characters, with upper and lower case letters, a number and a symbol.
                </small>
              )}
            </label>
          )}

          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? "Please wait…" : buttonText[mode]}
          </button>

          <div className="auth-links">
            {mode === "signIn" && (
              <>
                <button type="button" className="btn-link" onClick={() => goTo("forgot")}>
                  Forgot password?
                </button>
                <button type="button" className="btn-link" onClick={() => goTo("signUp")}>
                  New to Dibs? Create an account
                </button>
              </>
            )}
            {mode === "confirm" && (
              <button type="button" className="btn-link" disabled={busy} onClick={() => run(sendNewCode)}>
                Send a new code
              </button>
            )}
            {mode !== "signIn" && (
              <button type="button" className="btn-link" onClick={() => goTo("signIn")}>
                Back to sign in
              </button>
            )}
          </div>
        </form>
      </section>
    </main>
  );
}
