import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useSessionStore } from "@/auth/sessionStore";

const DEMO_PIN = "1234";

/**
 * PoC offline unlock — PIN is client-only and not a security control.
 * Represents a lightweight re-auth gate after re-opening the app with PHI in IndexedDB.
 */
export function OfflineUnlockPage() {
  const navigate = useNavigate();
  const setOffline = useSessionStore((s) => s.setOfflineUnlocked);
  const user = useSessionStore((s) => s.user);
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pin !== DEMO_PIN) {
      setError("Invalid PIN. For the PoC use 1234.");
      return;
    }
    setOffline(true);
    navigate("/", { replace: true });
  };

  return (
    <main className="app-main">
      <h1>Unlock session</h1>
      <p className="muted">
        Welcome back{user ? `, ${user.name}` : ""}. Enter the demo PIN to access locally cached patients. This gate clears when the
        browser tab session ends.
      </p>
      <form className="card stack" onSubmit={submit} style={{ maxWidth: 420 }}>
        <label className="stack">
          Demo PIN
          <input type="password" value={pin} onChange={(e) => setPin(e.target.value)} inputMode="numeric" autoFocus />
        </label>
        {error ? (
          <div className="banner error" role="alert">
            {error}
          </div>
        ) : null}
        <button className="btn" type="submit">
          Unlock
        </button>
        <p className="muted" style={{ margin: 0 }}>
          Architectural note: production would bind this to device biometrics, OS keystore, or step-up auth — not a static PIN.
        </p>
      </form>
    </main>
  );
}
