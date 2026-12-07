
import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { completePasswordRecovery } from "./authService";
import { useAuth } from "./AuthProvider";

export default function PasswordRecoveryScreen() {
  const navigate = useNavigate();
  const { finishPasswordRecovery } = useAuth();

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setMessage("");
    setError("");

    if (password !== confirmPassword) {
      setError("The passwords do not match.");
      return;
    }

    setBusy(true);

    try {
      await completePasswordRecovery(password);

      finishPasswordRecovery();

      setMessage("Your password has been changed. You can now sign in.");

      setTimeout(() => {
        navigate("/", { replace: true });
      }, 2000);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not change your password."
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main>
      <h1>Elsewhere</h1>
      <h2>Choose a new password</h2>

      <form onSubmit={handleSubmit}>
        <div>
          <label htmlFor="new-password">New password</label>
          <input
            id="new-password"
            type="password"
            autoComplete="new-password"
            minLength={12}
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </div>

        <div>
          <label htmlFor="confirm-password">Confirm new password</label>
          <input
            id="confirm-password"
            type="password"
            autoComplete="new-password"
            minLength={12}
            required
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
          />
        </div>

        <button type="submit" disabled={busy}>
          {busy ? "Please wait..." : "Change password"}
        </button>
      </form>

      {message && <p role="status">{message}</p>}
      {error && <p role="alert">{error}</p>}
    </main>
  );
}
