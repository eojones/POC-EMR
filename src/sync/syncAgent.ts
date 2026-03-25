import type { Assessment, PatientNote, SyncQueueItem, VisitNote } from "@/domain/models";
import { ApiError, apiRefreshToken, apiSaveAssessment, apiSavePatientNote, apiSaveVisitNote } from "@/api/mockApi";
import { useConnectivityStore } from "@/api/connectivity";
import {
  assessmentRepository,
  patientNoteRepository,
  visitNoteRepository,
} from "@/storage/repositories/formRepositories";
import { patientRepository } from "@/storage/repositories/patientRepository";
import { syncQueueRepository } from "@/storage/repositories/syncQueueRepository";
import { setMeta, META_KEYS } from "@/storage/metaStore";
import { queueItemId } from "./queueUtils";
import { useSessionStore } from "@/auth/sessionStore";

export type SyncEvent =
  | { type: "item_success"; itemId: string }
  | { type: "item_failed"; itemId: string; message: string }
  | { type: "item_conflict"; itemId: string; message: string }
  | { type: "queue_idle" };

const listeners = new Set<(e: SyncEvent) => void>();

export function subscribeSync(listener: (e: SyncEvent) => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function emit(e: SyncEvent) {
  listeners.forEach((l) => l(e));
}

let processing = false;

async function refreshSessionIfNeeded(): Promise<string | undefined> {
  const { token, expiresAt, setSession } = useSessionStore.getState();
  if (!token) return undefined;
  const exp = new Date(expiresAt).getTime();
  if (Date.now() > exp - 60_000) {
    try {
      const r = await apiRefreshToken(token);
      setSession({ token: r.token, user: r.user, expiresAt: r.expiresAt });
      return r.token;
    } catch {
      return undefined;
    }
  }
  return token;
}

export async function processSyncQueue(): Promise<void> {
  if (processing) return;
  if (!useConnectivityStore.getState().effectiveOnline()) return;

  processing = true;
  try {
    const token = await refreshSessionIfNeeded();
    if (!token) {
      processing = false;
      return;
    }

    const pending = await syncQueueRepository.pendingOrdered();
    const ordered = pending;

    for (const item of ordered) {
      if (!useConnectivityStore.getState().effectiveOnline()) break;

      const next: SyncQueueItem = { ...item, status: "processing", attempts: item.attempts + 1 };
      await syncQueueRepository.update(next);

      try {
        if (item.entityType === "visit_note") {
          const body = item.payload as VisitNote;
          const res = await apiSaveVisitNote(token, body, body.baseVersion);
          const saved = res.saved;
          await visitNoteRepository.put(saved);
          await syncQueueRepository.remove(item.id);
          emit({ type: "item_success", itemId: item.id });
        } else if (item.entityType === "assessment") {
          const body = item.payload as Assessment;
          const res = await apiSaveAssessment(token, body, body.baseVersion);
          await assessmentRepository.put(res.saved);
          await syncQueueRepository.remove(item.id);
          emit({ type: "item_success", itemId: item.id });
        } else if (item.entityType === "patient_note") {
          const body = item.payload as PatientNote;
          const res = await apiSavePatientNote(token, body, body.baseVersion);
          await patientNoteRepository.put(res.saved);
          const p = await patientRepository.get(body.patientId);
          if (p) {
            const saved = res.saved;
            p.notes = [
              {
                id: saved.serverId ?? saved.id,
                preview: saved.text.slice(0, 120),
                createdAt: saved.createdAt,
                createdBy: saved.createdBy,
                bookmarked: saved.bookmarked,
              },
              ...p.notes.filter((n) => n.id !== (saved.serverId ?? saved.id)),
            ];
            await patientRepository.put(p);
          }
          await syncQueueRepository.remove(item.id);
          emit({ type: "item_success", itemId: item.id });
        } else {
          await syncQueueRepository.remove(item.id);
        }
      } catch (e) {
        const msg = e instanceof ApiError ? e.message : "Unknown error";
        if (e instanceof ApiError && e.code === "conflict") {
          await markConflict(item);
          emit({ type: "item_conflict", itemId: item.id, message: msg });
        } else {
          const failed: SyncQueueItem = {
            ...next,
            status: "failed",
            errorMessage: msg,
          };
          await syncQueueRepository.update(failed);
          emit({ type: "item_failed", itemId: item.id, message: msg });
        }
      }
    }

    await setMeta(META_KEYS.lastFullSyncAt, new Date().toISOString());
    emit({ type: "queue_idle" });
  } finally {
    processing = false;
  }
}

async function markConflict(item: SyncQueueItem) {
  const failed: SyncQueueItem = {
    ...item,
    status: "conflict",
    errorMessage: "Server version changed",
  };
  await syncQueueRepository.update(failed);

  if (item.entityType === "visit_note") {
    const local = item.payload as VisitNote;
    await visitNoteRepository.put({ ...local, syncStatus: "conflict" });
  } else if (item.entityType === "assessment") {
    const local = item.payload as Assessment;
    const merged: Assessment = { ...(local as Assessment), syncStatus: "conflict" };
    await assessmentRepository.put(merged);
  } else if (item.entityType === "patient_note") {
    const local = item.payload as PatientNote;
    const merged: PatientNote = { ...(local as PatientNote), syncStatus: "conflict" };
    await patientNoteRepository.put(merged);
  }
}

export async function enqueueOrReplace(item: Omit<SyncQueueItem, "attempts"> & { attempts?: number }) {
  const row: SyncQueueItem = {
    attempts: item.attempts ?? 0,
    ...item,
  };
  await syncQueueRepository.enqueue(row);
}

/** Build deterministic id so repeated saves collapse to one queue row */
export function buildQueueItem(
  entityType: SyncQueueItem["entityType"],
  entityId: string,
  mutationType: SyncQueueItem["mutationType"],
  payload: unknown,
): SyncQueueItem {
  return {
    id: queueItemId(entityType, entityId),
    entityType,
    entityId,
    mutationType,
    payload,
    createdAt: new Date().toISOString(),
    attempts: 0,
    status: "pending",
  };
}
