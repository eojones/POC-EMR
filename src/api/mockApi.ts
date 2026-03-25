import type { Assessment, Patient, PatientNote, Task, User, VisitNote } from "@/domain/models";
import { useConnectivityStore } from "./connectivity";
import { mockServerState } from "./mockServerState";
import { DEMO_NURSE } from "./seedData";

export class ApiError extends Error {
  constructor(
    message: string,
    public code: "offline" | "unauthorized" | "conflict" | "server" | "token_expired",
  ) {
    super(message);
    Object.setPrototypeOf(this, ApiError.prototype);
  }
}

function delay(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

async function requireOnline() {
  await delay(120);
  if (!useConnectivityStore.getState().effectiveOnline()) {
    throw new ApiError("Network unavailable", "offline");
  }
}

export interface LoginResult {
  token: string;
  user: User;
  expiresAt: string;
}

export async function apiLogin(_email: string, _password: string): Promise<LoginResult> {
  await requireOnline();
  if (useConnectivityStore.getState().simulateSyncFailure) {
    throw new ApiError("Simulated login failure", "server");
  }
  const expires = new Date(Date.now() + 60 * 60 * 1000).toISOString();
  return {
    token: `mock.jwt.${crypto.randomUUID()}`,
    user: DEMO_NURSE,
    expiresAt: expires,
  };
}

export async function apiRefreshToken(token: string): Promise<LoginResult> {
  await requireOnline();
  if (!token.startsWith("mock.jwt.")) {
    throw new ApiError("Invalid session", "unauthorized");
  }
  if (useConnectivityStore.getState().simulateTokenExpired) {
    throw new ApiError("Token expired — re-authenticate online", "token_expired");
  }
  const expires = new Date(Date.now() + 60 * 60 * 1000).toISOString();
  return { token, user: DEMO_NURSE, expiresAt: expires };
}

function assertAuthed(token: string | undefined) {
  if (!token?.startsWith("mock.jwt.")) {
    throw new ApiError("Unauthorized", "unauthorized");
  }
  if (useConnectivityStore.getState().simulateTokenExpired) {
    throw new ApiError("Token expired", "token_expired");
  }
}

export async function apiFetchTasks(token: string): Promise<Task[]> {
  await requireOnline();
  assertAuthed(token);
  if (useConnectivityStore.getState().simulateSyncFailure) {
    throw new ApiError("Simulated task fetch failure", "server");
  }
  return [...mockServerState.tasks.values()];
}

export async function apiFetchPatientsForNurse(token: string, nurseId: string): Promise<Patient[]> {
  await requireOnline();
  assertAuthed(token);
  const today = "2025-03-24";
  return [...mockServerState.patients.values()].filter((p) => {
    if (p.assignedNurseIds.includes(nurseId)) return true;
    return p.schedule.some((s) => s.date === today);
  });
}

export async function apiFetchPatient(token: string, patientId: string): Promise<Patient | undefined> {
  await requireOnline();
  assertAuthed(token);
  const p = mockServerState.patients.get(patientId);
  return p ? structuredClone(p) : undefined;
}

function entityKey(kind: string, serverId: string) {
  return `${kind}:${serverId}`;
}

/** Simulate another user editing server copy — bumps version so client's baseVersion mismatches */
export function apiSimulateServerSideEdit(kind: "visit_note" | "assessment" | "patient_note", serverId: string) {
  const key = entityKey(kind, serverId);
  const ent = mockServerState.entities.get(key);
  if (ent) {
    ent.version = mockServerState.bumpVersion();
    ent.data.updatedAt = new Date().toISOString();
  }
}

export async function apiSaveVisitNote(
  token: string,
  body: VisitNote,
  baseVersion: number | undefined,
): Promise<{ saved: VisitNote; version: number }> {
  await requireOnline();
  assertAuthed(token);
  if (useConnectivityStore.getState().simulateSyncFailure) {
    throw new ApiError("Simulated save failure", "server");
  }
  const serverId = body.serverId ?? body.id;
  const key = entityKey("visit_note", serverId);
  const conflictFlag = useConnectivityStore.getState().simulateConflictOnNextSave;
  const existing = mockServerState.entities.get(key);

  if (existing && existing.kind === "visit_note") {
    if (conflictFlag || (baseVersion !== undefined && baseVersion !== existing.version)) {
      throw new ApiError("Version conflict", "conflict");
    }
    const v = mockServerState.bumpVersion();
    const merged: VisitNote = {
      ...body,
      serverId,
      localOnly: false,
      lastSyncedVersion: v,
      baseVersion: v,
      syncStatus: "synced",
    };
    existing.data = structuredClone(merged);
    existing.version = v;
    return { saved: structuredClone(merged), version: v };
  }

  const v = mockServerState.bumpVersion();
  const saved: VisitNote = {
    ...body,
    serverId,
    localOnly: false,
    lastSyncedVersion: v,
    baseVersion: v,
    syncStatus: "synced",
  };
  mockServerState.entities.set(key, { kind: "visit_note", data: structuredClone(saved), version: v });
  return { saved: structuredClone(saved), version: v };
}

export async function apiSaveAssessment(
  token: string,
  body: Assessment,
  baseVersion: number | undefined,
): Promise<{ saved: Assessment; version: number }> {
  await requireOnline();
  assertAuthed(token);
  if (useConnectivityStore.getState().simulateSyncFailure) {
    throw new ApiError("Simulated save failure", "server");
  }
  const serverId = body.serverId ?? body.id;
  const key = entityKey("assessment", serverId);
  const conflictFlag = useConnectivityStore.getState().simulateConflictOnNextSave;
  const existing = mockServerState.entities.get(key);

  if (existing && existing.kind === "assessment") {
    if (conflictFlag || (baseVersion !== undefined && baseVersion !== existing.version)) {
      throw new ApiError("Version conflict", "conflict");
    }
    const v = mockServerState.bumpVersion();
    const merged: Assessment = {
      ...body,
      serverId,
      localOnly: false,
      lastSyncedVersion: v,
      baseVersion: v,
      syncStatus: "synced",
    };
    existing.data = structuredClone(merged);
    existing.version = v;
    return { saved: structuredClone(merged), version: v };
  }

  const v = mockServerState.bumpVersion();
  const saved: Assessment = {
    ...body,
    serverId,
    localOnly: false,
    lastSyncedVersion: v,
    baseVersion: v,
    syncStatus: "synced",
  };
  mockServerState.entities.set(key, { kind: "assessment", data: structuredClone(saved), version: v });
  return { saved: structuredClone(saved), version: v };
}

export async function apiSavePatientNote(
  token: string,
  body: PatientNote,
  baseVersion: number | undefined,
): Promise<{ saved: PatientNote; version: number }> {
  await requireOnline();
  assertAuthed(token);
  if (useConnectivityStore.getState().simulateSyncFailure) {
    throw new ApiError("Simulated save failure", "server");
  }
  const serverId = body.serverId ?? body.id;
  const key = entityKey("patient_note", serverId);
  const conflictFlag = useConnectivityStore.getState().simulateConflictOnNextSave;
  const existing = mockServerState.entities.get(key);

  if (existing && existing.kind === "patient_note") {
    if (conflictFlag || (baseVersion !== undefined && baseVersion !== existing.version)) {
      throw new ApiError("Version conflict", "conflict");
    }
    const v = mockServerState.bumpVersion();
    const now = new Date().toISOString();
    const merged: PatientNote = {
      ...body,
      updatedAt: now,
      serverId,
      localOnly: false,
      lastSyncedVersion: v,
      baseVersion: v,
      syncStatus: "synced",
    };
    existing.data = structuredClone(merged);
    existing.version = v;
    // Append summary to patient chart notes in mock server
    const patient = mockServerState.patients.get(body.patientId);
    if (patient) {
      patient.notes.unshift({
        id: serverId,
        preview: body.text.slice(0, 120),
        createdAt: body.createdAt,
        createdBy: body.createdBy,
        bookmarked: body.bookmarked,
      });
    }
    return { saved: structuredClone(merged), version: v };
  }

  const v = mockServerState.bumpVersion();
  const now = new Date().toISOString();
  const saved: PatientNote = {
    ...body,
    updatedAt: now,
    serverId,
    localOnly: false,
    lastSyncedVersion: v,
    baseVersion: v,
    syncStatus: "synced",
  };
  mockServerState.entities.set(key, { kind: "patient_note", data: structuredClone(saved), version: v });
  const patient = mockServerState.patients.get(body.patientId);
  if (patient) {
    patient.notes.unshift({
      id: serverId,
      preview: body.text.slice(0, 120),
      createdAt: body.createdAt,
      createdBy: body.createdBy,
      bookmarked: body.bookmarked,
    });
  }
  return { saved: structuredClone(saved), version: v };
}

/** Fetch server copy for conflict resolution UI */
export async function apiGetServerEntity(
  token: string,
  kind: "visit_note" | "assessment" | "patient_note",
  serverId: string,
): Promise<{ data: VisitNote | Assessment | PatientNote; version: number } | undefined> {
  await requireOnline();
  assertAuthed(token);
  const ent = mockServerState.entities.get(entityKey(kind, serverId));
  if (!ent) return undefined;
  return { data: structuredClone(ent.data), version: ent.version };
}
