import { visitNoteRepository, assessmentRepository, patientNoteRepository } from "@/storage/repositories/formRepositories";
import { syncQueueRepository } from "@/storage/repositories/syncQueueRepository";

export async function countPendingChanges(): Promise<number> {
  const q = await syncQueueRepository.pendingOrdered();
  return q.length;
}

export async function countUnsyncedDrafts(): Promise<number> {
  const [vn, as, pn] = await Promise.all([
    visitNoteRepository.all(),
    assessmentRepository.all(),
    patientNoteRepository.all(),
  ]);
  const unsync = (x: { syncStatus: string }) =>
    x.syncStatus === "draft_local" ||
    x.syncStatus === "ready_to_sync" ||
    x.syncStatus === "sync_error" ||
    x.syncStatus === "conflict";
  return vn.filter(unsync).length + as.filter(unsync).length + pn.filter(unsync).length;
}
