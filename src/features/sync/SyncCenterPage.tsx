import { useEffect, useState } from "react";
import type { SyncQueueItem } from "@/domain/models";
import { syncQueueRepository } from "@/storage/repositories/syncQueueRepository";
import { getMeta, META_KEYS } from "@/storage/metaStore";
import { formatWhen } from "@/lib/format";
import { processSyncQueue } from "@/sync/syncAgent";
import { useConnectivityStore } from "@/api/connectivity";
import { runBootstrapSync } from "@/auth/bootstrapSync";
import { apiSimulateServerSideEdit } from "@/api/mockApi";

export function SyncCenterPage() {
  const effectiveOnline = useConnectivityStore((s) => s.effectiveOnline());
  const [items, setItems] = useState<SyncQueueItem[]>([]);
  const [lastSync, setLastSync] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const [conflictKind, setConflictKind] = useState<"visit_note" | "assessment" | "patient_note">("visit_note");
  const [conflictId, setConflictId] = useState("");

  const reload = async () => {
    setItems(await syncQueueRepository.all());
    setLastSync(await getMeta(META_KEYS.lastFullSyncAt));
  };

  useEffect(() => {
    void reload();
    const t = window.setInterval(() => void reload(), 1500);
    return () => window.clearInterval(t);
  }, []);

  const retry = async () => {
    setBusy(true);
    try {
      await processSyncQueue();
      await reload();
    } finally {
      setBusy(false);
    }
  };

  const pull = async () => {
    if (!effectiveOnline) return;
    setBusy(true);
    try {
      await runBootstrapSync();
      await reload();
    } catch {
      /* surfaced in UI via alert-free PoC — check connectivity toggles */
    } finally {
      setBusy(false);
    }
  };

  const bumpServer = () => {
    if (!conflictId.trim()) return;
    apiSimulateServerSideEdit(conflictKind, conflictId.trim());
  };

  return (
    <main className="app-main">
      <h1>Sync center</h1>
      <p className="muted">
        Queue order is deterministic (by creation time). Conflicts require explicit resolution in the originating form. Manual retry
        replays pending and failed items only.
      </p>

      <div className="card stack">
        <div className="row">
          <span className={`pill ${effectiveOnline ? "ok" : "bad"}`}>{effectiveOnline ? "Online" : "Offline"}</span>
          <span className="pill">Last full sync: {lastSync ? formatWhen(lastSync) : "—"}</span>
        </div>
        <div className="row">
          <button type="button" className="btn" disabled={busy || !effectiveOnline} onClick={() => void pull()}>
            Refresh from server (tasks + patients)
          </button>
          <button type="button" className="btn secondary" disabled={busy || !effectiveOnline} onClick={() => void retry()}>
            Run sync agent now
          </button>
        </div>
      </div>

      <div className="card stack">
        <h2 style={{ marginTop: 0 }}>Conflict demo helpers</h2>
        <p className="muted" style={{ marginTop: 0 }}>
          After a document successfully syncs it receives a server id equal to the local id. Enter that id to bump the mock server
          version, then edit locally offline and sync to surface a conflict.
        </p>
        <div className="row">
          <select value={conflictKind} onChange={(e) => setConflictKind(e.target.value as typeof conflictKind)}>
            <option value="visit_note">visit_note</option>
            <option value="assessment">assessment</option>
            <option value="patient_note">patient_note</option>
          </select>
          <input type="text" placeholder="server / local id" value={conflictId} onChange={(e) => setConflictId(e.target.value)} />
          <button type="button" className="btn secondary" onClick={bumpServer}>
            Bump server version
          </button>
        </div>
      </div>

      <div className="card" style={{ padding: 0 }}>
        <table className="table">
          <thead>
            <tr>
              <th>Entity</th>
              <th>Id</th>
              <th>Status</th>
              <th>Attempts</th>
              <th>Error</th>
            </tr>
          </thead>
          <tbody>
            {items.length === 0 ? (
              <tr>
                <td colSpan={5} className="muted">
                  Queue empty
                </td>
              </tr>
            ) : (
              items.map((i) => (
                <tr key={i.id}>
                  <td>
                    {i.entityType} · {i.mutationType}
                  </td>
                  <td style={{ wordBreak: "break-all" }}>{i.entityId}</td>
                  <td>{i.status}</td>
                  <td>{i.attempts}</td>
                  <td>{i.errorMessage ?? "—"}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </main>
  );
}
