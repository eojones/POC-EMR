import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import type { Assessment } from "@/domain/models";
import { useSessionStore } from "@/auth/sessionStore";
import { patientRepository } from "@/storage/repositories/patientRepository";
import { assessmentRepository } from "@/storage/repositories/formRepositories";
import { useFormEditLock } from "@/hooks/useFormEditLock";
import { businessStatusLabel, formatWhen, uiSyncLabel } from "@/lib/format";
import { useConnectivityStore } from "@/api/connectivity";
import { buildQueueItem, enqueueOrReplace, processSyncQueue } from "@/sync/syncAgent";
import { ConflictModal } from "@/components/ConflictModal";
import { apiGetServerEntity } from "@/api/mockApi";
import { syncQueueRepository } from "@/storage/repositories/syncQueueRepository";
import { queueItemId } from "@/sync/queueUtils";

export function AssessmentPage() {
  const { patientId = "", assessmentId: routeId = "" } = useParams();
  const navigate = useNavigate();
  const user = useSessionStore((s) => s.user);
  const token = useSessionStore((s) => s.token);
  const effectiveOnline = useConnectivityStore((s) => s.effectiveOnline());

  const [assessmentId, setAssessmentId] = useState(routeId);
  useEffect(() => {
    setAssessmentId(routeId);
  }, [routeId]);

  const newRedirected = useRef(false);
  useEffect(() => {
    if (routeId !== "new" || newRedirected.current) return;
    newRedirected.current = true;
    const id = crypto.randomUUID();
    navigate(`/patients/${patientId}/assessment/${id}`, { replace: true });
  }, [navigate, patientId, routeId]);

  const formKey = `${patientId}:assessment:${assessmentId}`;
  const { status: lockStatus } = useFormEditLock(formKey, Boolean(assessmentId) && routeId !== "new");

  const [patientLabel, setPatientLabel] = useState("");
  const [doc, setDoc] = useState<Assessment | null>(null);
  const [conflictOpen, setConflictOpen] = useState(false);
  const [serverCopy, setServerCopy] = useState<Assessment | undefined>();
  const saveTimer = useRef<number>();
  const readOnly = lockStatus === "foreign_active" || lockStatus === "contested";

  useEffect(() => {
    void (async () => {
      if (!patientId || routeId === "new") return;
      const p = await patientRepository.get(patientId);
      setPatientLabel(p ? `${p.lastName}, ${p.firstName}` : patientId);
      let a = await assessmentRepository.get(assessmentId);
      const now = new Date().toISOString();
      if (!a && user) {
        a = {
          id: assessmentId,
          patientId,
          localOnly: true,
          createdBy: user.name,
          createdAt: now,
          updatedAt: now,
          businessStatus: "in_progress",
          syncStatus: "draft_local",
          fields: {
            adlSummary: p ? `Prefill: baseline ADL per chart — ${p.firstName} ambulatory with assist.` : "",
            woundCheck: "None observed this visit (template).",
            painScore: undefined,
            teachingProvided: "",
            followUpNeeds: "",
          },
        };
        await assessmentRepository.put(a);
      }
      setDoc(a ?? null);
    })();
  }, [assessmentId, patientId, routeId, user]);

  const progress = useMemo(() => {
    if (!doc) return 0;
    const f = doc.fields;
    const nums = [
      f.adlSummary.trim() ? 1 : 0,
      f.woundCheck.trim() ? 1 : 0,
      f.teachingProvided.trim() ? 1 : 0,
      f.followUpNeeds.trim() ? 1 : 0,
      f.painScore != null && !Number.isNaN(f.painScore) ? 1 : 0,
    ];
    return (nums.reduce<number>((a, b) => a + b, 0) / 5) * 100;
  }, [doc]);

  const persistLocal = async (next: Assessment) => {
    await assessmentRepository.put(next);
    setDoc(next);
  };

  const scheduleSave = (next: Assessment) => {
    window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => void persistLocal(next), 450);
  };

  const patchFields = (patch: Partial<Assessment["fields"]>) => {
    if (!doc || readOnly) return;
    const now = new Date().toISOString();
    let syncStatus = doc.syncStatus;
    if (doc.syncStatus === "ready_to_sync") {
      void syncQueueRepository.remove(queueItemId("assessment", doc.id));
      syncStatus = "draft_local";
    } else if (doc.syncStatus === "synced") {
      syncStatus = "draft_local";
    }
    const next: Assessment = {
      ...doc,
      updatedAt: now,
      businessStatus: doc.businessStatus === "not_started" ? "in_progress" : doc.businessStatus,
      syncStatus,
      fields: { ...doc.fields, ...patch },
    };
    scheduleSave(next);
  };

  const markReady = async () => {
    if (!doc || readOnly) return;
    const now = new Date().toISOString();
    const next: Assessment = {
      ...doc,
      updatedAt: now,
      businessStatus: "completed",
      syncStatus: "ready_to_sync",
    };
    await persistLocal(next);
    await enqueueOrReplace(buildQueueItem("assessment", next.id, "update", next));
    if (effectiveOnline) void processSyncQueue();
  };

  const loadConflict = async () => {
    if (!doc || !token) return;
    const res = await apiGetServerEntity(token, "assessment", doc.serverId ?? doc.id);
    if (res?.data && "fields" in res.data && "adlSummary" in (res.data as Assessment).fields) {
      setServerCopy(res.data as Assessment);
      setConflictOpen(true);
    }
  };

  const resolveDiscard = async () => {
    if (!doc || !serverCopy) return;
    await syncQueueRepository.remove(queueItemId("assessment", doc.id));
    await persistLocal({ ...serverCopy, syncStatus: "synced" });
    setConflictOpen(false);
  };

  const resolveOverwrite = async () => {
    if (!doc || !token) return;
    const srv = await apiGetServerEntity(token, "assessment", doc.serverId ?? doc.id);
    const next: Assessment = {
      ...doc,
      baseVersion: srv?.version,
      syncStatus: "ready_to_sync",
      updatedAt: new Date().toISOString(),
    };
    await persistLocal(next);
    await syncQueueRepository.remove(queueItemId("assessment", doc.id));
    await enqueueOrReplace(buildQueueItem("assessment", next.id, "update", next));
    setConflictOpen(false);
    if (effectiveOnline) void processSyncQueue();
  };

  const resolveNewCopy = async () => {
    if (!doc || !user) return;
    await syncQueueRepository.remove(queueItemId("assessment", doc.id));
    const newId = crypto.randomUUID();
    const now = new Date().toISOString();
    const clone: Assessment = {
      ...doc,
      id: newId,
      serverId: undefined,
      localOnly: true,
      baseVersion: undefined,
      lastSyncedVersion: undefined,
      syncStatus: "draft_local",
      createdAt: now,
      updatedAt: now,
    };
    await assessmentRepository.delete(doc.id);
    await assessmentRepository.put(clone);
    setConflictOpen(false);
    navigate(`/patients/${patientId}/assessment/${newId}`, { replace: true });
  };

  if (!doc && routeId !== "new") {
    return (
      <main className="app-main">
        <p>Loading…</p>
      </main>
    );
  }

  if (!doc) {
    return (
      <main className="app-main">
        <p>Creating assessment…</p>
      </main>
    );
  }

  return (
    <main className="app-main">
      <div className="row" style={{ justifyContent: "space-between", alignItems: "center" }}>
        <div>
          <h1>Assessment</h1>
          <p className="muted" style={{ margin: 0 }}>
            {patientLabel} · {formatWhen(doc.updatedAt)}
          </p>
        </div>
        <Link className="btn ghost" to={`/patients/${patientId}`}>
          Back to chart
        </Link>
      </div>

      {readOnly ? (
        <div className="banner error lock-banner" role="status">
          Another tab is editing this assessment. This view is read-only for safety.
        </div>
      ) : null}

      <div className="card stack">
        <div className="row">
          <span className="tag">{uiSyncLabel(doc.syncStatus)}</span>
          <span className="tag">{businessStatusLabel(doc.businessStatus)}</span>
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

      {doc.syncStatus === "conflict" ? (
        <div className="banner error">
          Conflict detected.{" "}
          <button type="button" className="btn secondary" onClick={() => void loadConflict()} disabled={!effectiveOnline || readOnly}>
            Resolve…
          </button>
        </div>
      ) : null}

      <div className="card stack">
        <label className="stack">
          ADL summary
          <textarea value={doc.fields.adlSummary} disabled={readOnly} onChange={(e) => patchFields({ adlSummary: e.target.value })} />
        </label>
        <label className="stack">
          Wound check
          <textarea value={doc.fields.woundCheck} disabled={readOnly} onChange={(e) => patchFields({ woundCheck: e.target.value })} />
        </label>
        <label className="stack">
          Pain score (0–10)
          <input
            type="number"
            min={0}
            max={10}
            value={doc.fields.painScore ?? ""}
            disabled={readOnly}
            onChange={(e) => patchFields({ painScore: e.target.value === "" ? undefined : Number(e.target.value) })}
          />
        </label>
        <label className="stack">
          Teaching provided
          <textarea
            value={doc.fields.teachingProvided}
            disabled={readOnly}
            onChange={(e) => patchFields({ teachingProvided: e.target.value })}
          />
        </label>
        <label className="stack">
          Follow-up needs
          <textarea
            value={doc.fields.followUpNeeds}
            disabled={readOnly}
            onChange={(e) => patchFields({ followUpNeeds: e.target.value })}
          />
        </label>
      </div>

      <div className="row">
        <button type="button" className="btn" disabled={readOnly} onClick={() => void markReady()}>
          Mark complete &amp; queue for sync
        </button>
      </div>

      {serverCopy ? (
        <ConflictModal
          open={conflictOpen}
          title="Assessment conflict"
          local={doc}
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
