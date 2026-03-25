import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import type { VisitNote } from "@/domain/models";
import { useSessionStore } from "@/auth/sessionStore";
import { patientRepository } from "@/storage/repositories/patientRepository";
import { visitNoteRepository } from "@/storage/repositories/formRepositories";
import { useFormEditLock } from "@/hooks/useFormEditLock";
import { businessStatusLabel, formatWhen, uiSyncLabel } from "@/lib/format";
import { useConnectivityStore } from "@/api/connectivity";
import { buildQueueItem, enqueueOrReplace, processSyncQueue } from "@/sync/syncAgent";
import { ConflictModal } from "@/components/ConflictModal";
import { apiGetServerEntity } from "@/api/mockApi";
import { syncQueueRepository } from "@/storage/repositories/syncQueueRepository";
import { queueItemId } from "@/sync/queueUtils";

export function VisitNotePage() {
  const { patientId = "", noteId: routeNoteId = "" } = useParams();
  const navigate = useNavigate();
  const user = useSessionStore((s) => s.user);
  const token = useSessionStore((s) => s.token);
  const effectiveOnline = useConnectivityStore((s) => s.effectiveOnline());

  const [noteId, setNoteId] = useState(routeNoteId);
  useEffect(() => {
    setNoteId(routeNoteId);
  }, [routeNoteId]);

  const newRedirected = useRef(false);
  useEffect(() => {
    if (routeNoteId !== "new" || newRedirected.current) return;
    newRedirected.current = true;
    const id = crypto.randomUUID();
    navigate(`/patients/${patientId}/visit-note/${id}`, { replace: true });
  }, [navigate, patientId, routeNoteId]);

  const formKey = `${patientId}:visit:${noteId}`;
  const { status: lockStatus } = useFormEditLock(formKey, Boolean(noteId) && routeNoteId !== "new");

  const [patientLabel, setPatientLabel] = useState("");
  const [note, setNote] = useState<VisitNote | null>(null);
  const [conflictOpen, setConflictOpen] = useState(false);
  const [serverCopy, setServerCopy] = useState<VisitNote | undefined>();
  const saveTimer = useRef<number>();

  const readOnly = lockStatus === "foreign_active" || lockStatus === "contested";

  useEffect(() => {
    void (async () => {
      if (!patientId || routeNoteId === "new") return;
      const p = await patientRepository.get(patientId);
      setPatientLabel(p ? `${p.lastName}, ${p.firstName}` : patientId);
      let n = await visitNoteRepository.get(noteId);
      const now = new Date().toISOString();
      if (!n && user) {
        n = {
          id: noteId,
          patientId,
          localOnly: true,
          createdBy: user.name,
          createdAt: now,
          updatedAt: now,
          businessStatus: "in_progress",
          syncStatus: "draft_local",
          fields: {
            subjective: p ? `Prefill: ${p.firstName} reports general follow-up per POC.` : "",
            objective: p ? `Vitals stable per last visit ; field review ongoing.` : "",
            interventions: "",
            response: "",
          },
        };
        await visitNoteRepository.put(n);
      }
      setNote(n ?? null);
    })();
  }, [noteId, patientId, routeNoteId, user]);

  const progress = useMemo(() => {
    if (!note) return 0;
    const f = note.fields;
    const parts = [f.subjective, f.objective, f.interventions, f.response].map((x) => (x.trim().length > 0 ? 1 : 0));
    return (parts.reduce<number>((a, b) => a + b, 0) / 4) * 100;
  }, [note]);

  const persistLocal = async (next: VisitNote) => {
    await visitNoteRepository.put(next);
    setNote(next);
  };

  const scheduleSave = (next: VisitNote) => {
    window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => {
      void persistLocal(next);
    }, 450);
  };

  const patchFields = (patch: Partial<VisitNote["fields"]>) => {
    if (!note || readOnly) return;
    const now = new Date().toISOString();
    let syncStatus = note.syncStatus;
    if (note.syncStatus === "ready_to_sync") {
      void syncQueueRepository.remove(queueItemId("visit_note", note.id));
      syncStatus = "draft_local";
    } else if (note.syncStatus === "synced") {
      syncStatus = "draft_local";
    }
    const next: VisitNote = {
      ...note,
      updatedAt: now,
      businessStatus: note.businessStatus === "not_started" ? "in_progress" : note.businessStatus,
      syncStatus,
      fields: { ...note.fields, ...patch },
    };
    scheduleSave(next);
  };

  const markReady = async () => {
    if (!note || readOnly) return;
    const now = new Date().toISOString();
    const next: VisitNote = {
      ...note,
      updatedAt: now,
      businessStatus: "completed",
      syncStatus: "ready_to_sync",
      fields: { ...note.fields, evvCompletedAt: now },
    };
    await persistLocal(next);
    await enqueueOrReplace(buildQueueItem("visit_note", next.id, "update", next));
    if (effectiveOnline) void processSyncQueue();
  };

  const loadConflict = async () => {
    if (!note || !token) return;
    const sid = note.serverId ?? note.id;
    const res = await apiGetServerEntity(token, "visit_note", sid);
    if (res?.data && "fields" in res.data) {
      setServerCopy(res.data as VisitNote);
      setConflictOpen(true);
    }
  };

  const resolveDiscard = async () => {
    if (!note || !serverCopy) return;
    await syncQueueRepository.remove(queueItemId("visit_note", note.id));
    await persistLocal({ ...serverCopy, syncStatus: "synced" });
    setConflictOpen(false);
  };

  const resolveOverwrite = async () => {
    if (!note || !token) return;
    const srv = await apiGetServerEntity(token, "visit_note", note.serverId ?? note.id);
    const version = srv?.version;
    const now = new Date().toISOString();
    const next: VisitNote = {
      ...note,
      baseVersion: version,
      syncStatus: "ready_to_sync",
      updatedAt: now,
    };
    await persistLocal(next);
    await syncQueueRepository.remove(queueItemId("visit_note", note.id));
    await enqueueOrReplace(buildQueueItem("visit_note", next.id, "update", next));
    setConflictOpen(false);
    if (effectiveOnline) void processSyncQueue();
  };

  const resolveNewCopy = async () => {
    if (!note || !user) return;
    await syncQueueRepository.remove(queueItemId("visit_note", note.id));
    const newId = crypto.randomUUID();
    const now = new Date().toISOString();
    const clone: VisitNote = {
      ...note,
      id: newId,
      serverId: undefined,
      localOnly: true,
      baseVersion: undefined,
      lastSyncedVersion: undefined,
      syncStatus: "draft_local",
      createdAt: now,
      updatedAt: now,
    };
    await visitNoteRepository.delete(note.id);
    await visitNoteRepository.put(clone);
    setConflictOpen(false);
    navigate(`/patients/${patientId}/visit-note/${newId}`, { replace: true });
  };

  if (!note && routeNoteId !== "new") {
    return (
      <main className="app-main">
        <p>Loading…</p>
      </main>
    );
  }

  if (!note) {
    return (
      <main className="app-main">
        <p>Creating visit…</p>
      </main>
    );
  }

  return (
    <main className="app-main">
      <div className="row" style={{ justifyContent: "space-between", alignItems: "center" }}>
        <div>
          <h1>Visit note</h1>
          <p className="muted" style={{ margin: 0 }}>
            {patientLabel} · {formatWhen(note.updatedAt)}
          </p>
        </div>
        <Link className="btn ghost" to={`/patients/${patientId}`}>
          Back to chart
        </Link>
      </div>

      {readOnly ? (
        <div className="banner error lock-banner" role="status">
          This form is open for editing in another tab. You can review in read-only mode or close this tab and return to the editor.
          {lockStatus === "contested" ? " (Lock contention detected — first tab wins.)" : null}
        </div>
      ) : null}

      <div className="card stack">
        <div className="row">
          <span className="tag">{uiSyncLabel(note.syncStatus)}</span>
          <span className="tag">{businessStatusLabel(note.businessStatus)}</span>
          {note.fields.evvCompletedAt ? <span className="pill ok">EVV recorded (local)</span> : null}
        </div>
        <div>
          <div className="muted" style={{ fontSize: 12 }}>
            Progress
          </div>
          <div className="progress-bar">
            <div style={{ width: `${progress}%` }} />
          </div>
        </div>
      </div>

      {note.syncStatus === "conflict" ? (
        <div className="banner error">
          Version conflict.{" "}
          <button type="button" className="btn secondary" onClick={() => void loadConflict()} disabled={!effectiveOnline || readOnly}>
            Resolve…
          </button>
        </div>
      ) : null}

      <div className="card stack">
        <label className="stack">
          Subjective
          <textarea
            value={note.fields.subjective}
            disabled={readOnly}
            onChange={(e) => patchFields({ subjective: e.target.value })}
          />
        </label>
        <label className="stack">
          Objective
          <textarea value={note.fields.objective} disabled={readOnly} onChange={(e) => patchFields({ objective: e.target.value })} />
        </label>
        <label className="stack">
          Interventions
          <textarea
            value={note.fields.interventions}
            disabled={readOnly}
            onChange={(e) => patchFields({ interventions: e.target.value })}
          />
        </label>
        <label className="stack">
          Patient response
          <textarea value={note.fields.response} disabled={readOnly} onChange={(e) => patchFields({ response: e.target.value })} />
        </label>
      </div>

      <div className="row" style={{ gap: 8 }}>
        <button type="button" className="btn" disabled={readOnly} onClick={() => void markReady()}>
          Mark complete &amp; queue for sync
        </button>
        <p className="muted" style={{ margin: 0, maxWidth: 520 }}>
          Completing offline only marks <strong>ready to sync</strong>. Billing-sensitive finalization happens after successful server
          acknowledgment.
        </p>
      </div>

      {serverCopy ? (
        <ConflictModal
          open={conflictOpen}
          title="Visit note conflict"
          local={note}
          server={serverCopy}
          onClose={() => setConflictOpen(false)}
          onDiscardLocal={() => void resolveDiscard()}
          onOverwriteServer={() => void resolveOverwrite()}
          onSaveNewCopy={() => void resolveNewCopy()}
        />
      ) : null}
    </main>
  );
}
