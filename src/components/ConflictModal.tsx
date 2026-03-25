import type { Assessment, PatientNote, VisitNote } from "@/domain/models";
import { businessStatusLabel, formatWhen } from "@/lib/format";

type Props = {
  open: boolean;
  title: string;
  local: VisitNote | Assessment | PatientNote;
  server: VisitNote | Assessment | PatientNote;
  onClose: () => void;
  onOverwriteServer: () => void;
  onDiscardLocal: () => void;
  onSaveNewCopy: () => void;
};

function summarizeEntity(e: VisitNote | Assessment | PatientNote) {
  if ("fields" in e && "subjective" in e.fields) {
    const vn = e as VisitNote;
    return (
      <ul className="conflict-list">
        <li>Business: {businessStatusLabel(vn.businessStatus)}</li>
        <li>Updated: {formatWhen(vn.updatedAt)}</li>
        <li>S: {vn.fields.subjective.slice(0, 120) || "—"}</li>
        <li>O: {vn.fields.objective.slice(0, 120) || "—"}</li>
      </ul>
    );
  }
  if ("fields" in e && "adlSummary" in e.fields) {
    const a = e as Assessment;
    return (
      <ul className="conflict-list">
        <li>Business: {businessStatusLabel(a.businessStatus)}</li>
        <li>Updated: {formatWhen(a.updatedAt)}</li>
        <li>ADL: {a.fields.adlSummary.slice(0, 120) || "—"}</li>
      </ul>
    );
  }
  const n = e as PatientNote;
  return (
    <ul className="conflict-list">
      <li>Type: {n.noteType}</li>
      <li>Updated: {formatWhen(n.updatedAt)}</li>
      <li>{n.text.slice(0, 200) || "—"}</li>
    </ul>
  );
}

export function ConflictModal({ open, title, local, server, onClose, onOverwriteServer, onDiscardLocal, onSaveNewCopy }: Props) {
  if (!open) return null;
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="conflict-title">
      <div className="modal conflict-modal">
        <h2 id="conflict-title">{title}</h2>
        <p className="muted">The server copy changed since your last sync. Choose how to proceed. The PoC does not merge automatically.</p>
        <div className="conflict-grid">
          <div>
            <h3>Your draft</h3>
            {summarizeEntity(local)}
          </div>
          <div>
            <h3>Server version</h3>
            {summarizeEntity(server)}
          </div>
        </div>
        <div className="modal-actions">
          <button type="button" className="btn secondary" onClick={onDiscardLocal}>
            Discard local
          </button>
          <button type="button" className="btn secondary" onClick={onSaveNewCopy}>
            Save local as new draft copy
          </button>
          <button type="button" className="btn danger" onClick={onOverwriteServer}>
            Overwrite server
          </button>
          <button type="button" className="btn ghost" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
