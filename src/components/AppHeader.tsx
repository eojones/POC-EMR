import { NavLink, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { useConnectivityStore } from "@/api/connectivity";
import { getMeta, META_KEYS } from "@/storage/metaStore";
import { countPendingChanges } from "@/lib/syncUi";
import { processSyncQueue, subscribeSync } from "@/sync/syncAgent";
import { formatWhen } from "@/lib/format";
import { useSessionStore } from "@/auth/sessionStore";

export function AppHeader({ demoOpen, onToggleDemo }: { demoOpen: boolean; onToggleDemo: () => void }) {
  const navigate = useNavigate();
  const clearSession = useSessionStore((s) => s.clearSession);
  const effective = useConnectivityStore((s) => s.effectiveOnline());
  const [lastSync, setLastSync] = useState<string | undefined>();
  const [pending, setPending] = useState(0);
  const [toast, setToast] = useState<string | null>(null);

  const refresh = async () => {
    setLastSync(await getMeta(META_KEYS.lastFullSyncAt));
    setPending(await countPendingChanges());
  };

  useEffect(() => {
    void refresh();
    const t = window.setInterval(() => void refresh(), 2000);
    const unsub = subscribeSync((e) => {
      void refresh();
      if (e.type === "item_success") setToast("Sync: item uploaded");
      if (e.type === "item_failed") setToast(`Sync failed: ${e.message}`);
      if (e.type === "item_conflict") setToast(`Conflict: ${e.message}`);
    });
    return () => {
      window.clearInterval(t);
      unsub();
    };
  }, []);

  useEffect(() => {
    if (effective) void processSyncQueue();
  }, [effective]);

  useEffect(() => {
    if (!toast) return;
    const h = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(h);
  }, [toast]);

  return (
    <>
      <header className="app-header">
        <div className="header-inner">
          <div className="brand">Skilled Clinical EMR · PoC</div>
          <div className="status-pills">
            <span className={`pill ${effective ? "ok" : "bad"}`}>{effective ? "Online" : "Offline"}</span>
            <span className="pill warn">Pending queue: {pending}</span>
            <span className="pill">Last sync: {lastSync ? formatWhen(lastSync) : "—"}</span>
          </div>
          <nav className="meta-nav">
            <NavLink to="/" end>
              Dashboard
            </NavLink>
            <NavLink to="/patients">Patients</NavLink>
            <NavLink to="/sync">Sync</NavLink>
            <button type="button" className="btn ghost" onClick={onToggleDemo}>
              {demoOpen ? "Hide demo toggles" : "Demo toggles"}
            </button>
            <button
              type="button"
              className="btn ghost"
              onClick={() => {
                clearSession();
                navigate("/login", { replace: true });
              }}
            >
              Log out
            </button>
          </nav>
        </div>
      </header>
      {toast ? <div className="toast">{toast}</div> : null}
    </>
  );
}
