import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import type { PatientNote } from "@/domain/models";
import { useSessionStore } from "@/auth/sessionStore";
import { patientNoteRepository } from "@/storage/repositories/formRepositories";
import { patientRepository } from "@/storage/repositories/patientRepository";
import { formatWhen, uiSyncLabel } from "@/lib/format";
import { buildQueueItem, enqueueOrReplace, processSyncQueue } from "@/sync/syncAgent";
import { useConnectivityStore } from "@/api/connectivity";

export function PatientNotesPage() {
  const { patientId = "" } = useParams();
  const user = useSessionStore((s) => s.user);
  const effectiveOnline = useConnectivityStore((s) => s.effectiveOnline());
  const [patientLabel, setPatientLabel] = useState("");
  const [notes, setNotes] = useState<PatientNote[]>([]);
  const [text, setText] = useState("");
  const [noteType, setNoteType] = useState<PatientNote["noteType"]>("chart");
  const [bookmarked, setBookmarked] = useState(false);
  const [critical, setCritical] = useState(false);

  const reload = async () => {
    const p = await patientRepository.get(patientId);
    setPatientLabel(p ? `${p.lastName}, ${p.firstName}` : patientId);
    setNotes(await patientNoteRepository.listForPatient(patientId));
  };

  useEffect(() => {
    void reload();
  }, [patientId]);

  const addNote = async () => {
    if (!user || !text.trim()) return;
    const now = new Date().toISOString();
    const n: PatientNote = {
      id: crypto.randomUUID(),
      patientId,
      noteType,
      text: text.trim(),
      bookmarked,
      criticalFlag: critical,
      createdAt: now,
      updatedAt: now,
      createdBy: user.name,
      syncStatus: "ready_to_sync",
      localOnly: true,
    };
    await patientNoteRepository.put(n);
    await enqueueOrReplace(buildQueueItem("patient_note", n.id, "create", n));
    setText("");
    setBookmarked(false);
    setCritical(false);
    await reload();
    if (effectiveOnline) void processSyncQueue();
  };

  return (
    <main className="app-main">
      <div className="row" style={{ justifyContent: "space-between", alignItems: "center" }}>
        <div>
          <h1>Patient notes</h1>
          <p className="muted" style={{ margin: 0 }}>
            {patientLabel}
          </p>
        </div>
        <Link className="btn ghost" to={`/patients/${patientId}`}>
          Chart
        </Link>
      </div>

      <div className="card stack">
        <h2 style={{ marginTop: 0 }}>Add note</h2>
        <label className="stack">
          Type
          <select value={noteType} onChange={(e) => setNoteType(e.target.value as PatientNote["noteType"])}>
            <option value="chart">Chart</option>
            <option value="operational">Operational</option>
          </select>
        </label>
        <label className="stack">
          Text
          <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Short, field-appropriate documentation" />
        </label>
        <label className="row">
          <input type="checkbox" checked={bookmarked} onChange={(e) => setBookmarked(e.target.checked)} />
          Bookmark
        </label>
        <label className="row">
          <input type="checkbox" checked={critical} onChange={(e) => setCritical(e.target.checked)} />
          Critical / safety flag
        </label>
        <button type="button" className="btn" onClick={() => void addNote()}>
          Save locally &amp; queue sync
        </button>
      </div>

      <div className="card stack">
        <h2 style={{ marginTop: 0 }}>On this device</h2>
        {notes.length === 0 ? <p className="muted">No local notes yet.</p> : null}
        <ul>
          {notes.map((n) => (
            <li key={n.id} style={{ marginBottom: 12 }}>
              <div className="row">
                <span className="tag">{n.noteType}</span>
                <span className="tag">{uiSyncLabel(n.syncStatus)}</span>
                {n.bookmarked ? <span className="tag">Bookmarked</span> : null}
                {n.criticalFlag ? <span className="tag overdue">Critical</span> : null}
              </div>
              <div className="muted">
                {formatWhen(n.updatedAt)} · {n.createdBy}
              </div>
              <div>{n.text}</div>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
