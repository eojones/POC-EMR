import { useConnectivityStore } from "@/api/connectivity";

export function DemoToggles() {
  const {
    forceOffline,
    simulateConflictOnNextSave,
    simulateSyncFailure,
    simulateTokenExpired,
    setForceOffline,
    setSimulateConflict,
    setSimulateSyncFailure,
    setSimulateTokenExpired,
    effectiveOnline,
  } = useConnectivityStore();

  return (
    <div className="demo-panel">
      <h3>Developer / demo toggles</h3>
      <div className="stack">
        <label className="row">
          <input type="checkbox" checked={forceOffline} onChange={(e) => setForceOffline(e.target.checked)} />
          Force offline (app treats network as down)
        </label>
        <label className="row">
          <input
            type="checkbox"
            checked={simulateConflictOnNextSave}
            onChange={(e) => setSimulateConflict(e.target.checked)}
          />
          Simulate version conflict on next server save
        </label>
        <label className="row">
          <input type="checkbox" checked={simulateSyncFailure} onChange={(e) => setSimulateSyncFailure(e.target.checked)} />
          Simulate API/sync failure (login, fetch, save)
        </label>
        <label className="row">
          <input
            type="checkbox"
            checked={simulateTokenExpired}
            onChange={(e) => setSimulateTokenExpired(e.target.checked)}
          />
          Simulate token expired on guarded API calls
        </label>
        <p className="muted" style={{ margin: 0 }}>
          Effective online state: <strong>{effectiveOnline() ? "online" : "offline"}</strong> (also respects browser connectivity when
          force-offline is off)
        </p>
      </div>
    </div>
  );
}
