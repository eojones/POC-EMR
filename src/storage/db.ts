/**
 * ARCHITECTURE / SECURITY (PoC): IndexedDB holds mock PHI for demonstration.
 * A production deployment on BYOD must add device controls, encryption at rest,
 * audit logs, session hardening, and organizational policy — not only app code.
 */
import Dexie, { type Table } from "dexie";
import type {
  Assessment,
  Patient,
  PatientNote,
  Task,
  VisitNote,
  SyncQueueItem,
} from "@/domain/models";

export interface MetaRow {
  key: string;
  value: string;
}

export interface FormLockRow {
  key: string;
  tabId: string;
  acquiredAt: number;
}

/** Central IndexedDB schema — repositories read/write through Dexie tables only */
export class EmrDatabase extends Dexie {
  patients!: Table<Patient, string>;
  tasks!: Table<Task, string>;
  visitNotes!: Table<VisitNote, string>;
  assessments!: Table<Assessment, string>;
  patientNotes!: Table<PatientNote, string>;
  syncQueue!: Table<SyncQueueItem, string>;
  meta!: Table<MetaRow, string>;
  formLocks!: Table<FormLockRow, string>;

  constructor() {
    super("emr_poc_v1");
    this.version(1).stores({
      patients: "id, lastSyncedAt",
      tasks: "id, patientId, assigneeId, dueDate, status",
      visitNotes: "id, patientId, serverId, syncStatus, updatedAt",
      assessments: "id, patientId, serverId, syncStatus, updatedAt",
      patientNotes: "id, patientId, serverId, syncStatus",
      syncQueue: "id, entityType, entityId, status, createdAt",
      meta: "key",
      formLocks: "key, tabId",
    });
  }
}

export const db = new EmrDatabase();
