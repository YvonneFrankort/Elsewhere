
import { useState, type FormEvent } from "react";
import "./AuthScreen.css";
import {
    signInWithEmail,
    signUpWithEmail,
    requestPasswordReset,
} from "./authService";
import { useAuth } from "./AuthProvider";

interface AuthScreenProps {
    onCancel?: () => void;
}

export default function AuthScreen({ onCancel }: AuthScreenProps) {
    const { refreshAuthState } = useAuth();

    const [mode, setMode] = useState<"sign-in" | "sign-up" | "reset">("sign-in");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();

        setMessage("");
        setError("");
        setBusy(true);

        try {
            if (mode === "sign-in") {
                await signInWithEmail(email.trim(), password);
                await refreshAuthState();
            } else if (mode === "sign-up") {
                const result = await signUpWithEmail(email.trim(), password);

                if (result.session) {
                    setMessage(
                        "Account created. You can now sign in."
                    );
                } else {
                    setMessage(
                        "Account created. Check your email and confirm your address before signing in."
                    );
                }

                setMode("sign-in");
                setPassword("");
            } else {
                await requestPasswordReset(email.trim());

                setMessage(
                    "If an account exists for this email, a password recovery link has been sent."
                );
            }
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Authentication failed."
            );
        } finally {
            setBusy(false);
        }
    }

    return (
  <main className="auth-shell">
    <section className="auth-card">
      <h1 className="auth-title">Elsewhere</h1>

      <p className="auth-tagline">
        Keeps your memories
      </p>

      <div className="auth-icons">
        <span>📸 Photos</span>
        <span>📝 Notes</span>
        <span>🗺️ Places</span>
      </div>

      <h2 className="auth-heading">
        {mode === "sign-in"
          ? "Welcome back"
          : mode === "sign-up"
            ? "Create account"
            : "Reset password"}
      </h2>

      <form onSubmit={handleSubmit}>
        <div className="auth-field">
          <label htmlFor="auth-email">Email</label>
          <input
            id="auth-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </div>

        {mode !== "reset" && (
          <div className="auth-field">
            <label htmlFor="auth-password">Password</label>
            <input
              id="auth-password"
              type="password"
              autoComplete={
                mode === "sign-in"
                  ? "current-password"
                  : "new-password"
              }
              minLength={12}
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </div>
        )}

        <button
          className="auth-primary-button"
          type="submit"
          disabled={busy}
        >
          {busy
            ? "Please wait..."
            : mode === "sign-in"
              ? "Sign in"
              : mode === "sign-up"
                ? "Create account"
                : "Send recovery email"}
        </button>
      </form>

      {message && (
        <p className="auth-message" role="status">
          {message}
        </p>
      )}

      {error && (
        <p className="auth-error" role="alert">
          {error}
        </p>
      )}

      <div className="auth-footer">
        {mode === "sign-in" && (
          <>
            <p>Don't have an account?</p>

            <button
              className="auth-text-button"
              type="button"
              disabled={busy}
              onClick={() => {
                setMode("sign-up");
                setMessage("");
                setError("");
              }}
            >
              Create an account
            </button>

            <button
              className="auth-text-button"
              type="button"
              disabled={busy}
              onClick={() => {
                setMode("reset");
                setMessage("");
                setError("");
              }}
            >
              Forgot password?
            </button>
          </>
        )}

        {mode === "sign-up" && (
          <>
            <p>Already have an account?</p>

            <button
              className="auth-text-button"
              type="button"
              disabled={busy}
              onClick={() => {
                setMode("sign-in");
                setMessage("");
                setError("");
              }}
            >
              Return to sign in
            </button>
          </>
        )}

        {mode === "reset" && (
          <button
            className="auth-text-button"
            type="button"
            disabled={busy}
            onClick={() => {
              setMode("sign-in");
              setMessage("");
              setError("");
            }}
          >
            Return to sign in
          </button>
        )}

        {onCancel && (
          <button
            className="auth-cancel-button"
            type="button"
            onClick={onCancel}
            disabled={busy}
          >
            Cancel
          </button>
        )}
      </div>
    </section>
  </main>
);
}
