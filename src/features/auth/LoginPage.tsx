import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiLogin, ApiError } from "@/api/mockApi";
import { useConnectivityStore } from "@/api/connectivity";
import { useSessionStore } from "@/auth/sessionStore";
import { runBootstrapSync } from "@/auth/bootstrapSync";

export function LoginPage() {
  const navigate = useNavigate();
  const setSession = useSessionStore((s) => s.setSession);
  const effectiveOnline = useConnectivityStore((s) => s.effectiveOnline());
  const [email, setEmail] = useState("nurse@demo.local");
  const [password, setPassword] = useState("demo");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!effectiveOnline) {
      setError("Initial login requires an online connection. Use demo toggles to restore online mode.");
      return;
    }
    setBusy(true);
    try {
      const res = await apiLogin(email, password);
      setSession({ token: res.token, user: res.user, expiresAt: res.expiresAt });
      await runBootstrapSync();
      navigate("/unlock", { replace: true });
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Login failed";
      setError(msg);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="app-main">
      <h1>Sign in (mock)</h1>
      <p className="muted">
        Field nurse PoC — first login must be online to seed IndexedDB with assigned patients and tasks. Session token is mocked.
      </p>
      {!effectiveOnline ? (
        <div className="banner error" style={{ marginTop: 12 }}>
          You appear offline. Turn off <kbd>Force offline</kbd> in demo toggles (after signing in you can use offline unlock).
        </div>
      ) : null}
      <form className="card stack" onSubmit={submit} style={{ maxWidth: 520 }}>
        <label className="stack">
          Email
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" />
        </label>
        <label className="stack">
          Password
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
          />
        </label>
        {error ? (
          <div className="banner error" role="alert">
            {error}
          </div>
        ) : null}
        <button className="btn" type="submit" disabled={busy || !effectiveOnline}>
          {busy ? "Signing in…" : "Sign in & sync"}
        </button>
      </form>
    </main>
  );
}
