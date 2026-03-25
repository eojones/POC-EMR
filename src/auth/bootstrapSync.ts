import { apiFetchPatientsForNurse, apiFetchTasks } from "@/api/mockApi";
import { useSessionStore } from "./sessionStore";
import { patientRepository } from "@/storage/repositories/patientRepository";
import { taskRepository } from "@/storage/repositories/taskRepository";
import { setMeta, getMeta, META_KEYS } from "@/storage/metaStore";
import { processSyncQueue } from "@/sync/syncAgent";

/** Online-only initial pull of nurse-boundary patients and tasks into IndexedDB */
export async function runBootstrapSync(): Promise<void> {
  const { token, user } = useSessionStore.getState();
  if (!token || !user) throw new Error("Not authenticated");
  const patients = await apiFetchPatientsForNurse(token, user.id);
  const now = new Date().toISOString();
  const stamped = patients.map((p) => ({ ...p, lastSyncedAt: now }));
  await patientRepository.upsertMany(stamped);
  const tasks = await apiFetchTasks(token);
  await taskRepository.replaceAll(tasks);
  await setMeta(META_KEYS.hasCompletedOnlineBootstrap, "true");
  await setMeta(META_KEYS.lastFullSyncAt, now);
  await processSyncQueue();
}

export async function hasBootstrapCompleted(): Promise<boolean> {
  return (await getMeta(META_KEYS.hasCompletedOnlineBootstrap)) === "true";
}
