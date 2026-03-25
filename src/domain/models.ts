/** Sync lifecycle shown in UI */
export type UiSyncStatus =
  | "draft_local"
  | "ready_to_sync"
  | "syncing"
  | "synced"
  | "sync_error"
  | "conflict";

/** Clinical / workflow status — "completed" is not authoritative until server confirms */
export type BusinessFormStatus = "not_started" | "in_progress" | "in_qa" | "completed";

export type TaskStatus = "pending" | "in_progress" | "completed" | "overdue";

export type PatientNoteType = "chart" | "operational";

export type EntityType =
  | "visit_note"
  | "assessment"
  | "patient_note"
  | "patient_snapshot"
  | "tasks_snapshot";

export type SyncQueueMutation = "create" | "update" | "delete";

export type SyncQueueItemStatus = "pending" | "processing" | "completed" | "failed" | "conflict";

export interface User {
  id: string;
  name: string;
  role: "field_nurse" | "supervisor" | "admin";
}

export interface ContactInfo {
  phone: string;
  email?: string;
  address: string;
}

export interface EmergencyContact {
  name: string;
  relationship: string;
  phone: string;
}

export interface PayorInfo {
  primary: string;
  memberId: string;
  groupNumber?: string;
}

export interface Diagnosis {
  code: string;
  description: string;
  isPrimary: boolean;
}

export interface ProviderRef {
  name: string;
  specialty: string;
  npi?: string;
}

export interface CareTeamMember {
  role: string;
  name: string;
}

export interface MedicationSnapshot {
  name: string;
  dose: string;
  frequency: string;
  route?: string;
}

export interface OrderSnapshot {
  description: string;
  type: string;
  startDate: string;
  status: string;
}

export interface ScheduleEntry {
  date: string;
  timeWindow: string;
  type: string;
  notes?: string;
}

export interface ChartNoteSummary {
  id: string;
  preview: string;
  createdAt: string;
  createdBy: string;
  bookmarked?: boolean;
}

export interface Patient {
  id: string;
  firstName: string;
  lastName: string;
  age: number;
  gender: string;
  contactInfo: ContactInfo;
  emergencyContacts: EmergencyContact[];
  payorInfo: PayorInfo;
  priorityCode: "routine" | "priority" | "high_risk";
  diagnoses: Diagnosis[];
  providers: ProviderRef[];
  careTeam: CareTeamMember[];
  medications: MedicationSnapshot[];
  orders: OrderSnapshot[];
  schedule: ScheduleEntry[];
  notes: ChartNoteSummary[];
  activePlanOfCareSummary: string;
  /** ISO timestamp — boundary for offline chart freshness */
  lastSyncedAt: string;
  assignedNurseIds: string[];
}

export interface Task {
  id: string;
  patientId: string;
  type: string;
  dueDate: string;
  assigneeId: string;
  status: TaskStatus;
}

export interface VisitNoteFields {
  subjective: string;
  objective: string;
  interventions: string;
  response: string;
  /** EVV placeholder — set when user marks complete ready for sync */
  evvCompletedAt?: string;
}

export interface VisitNote {
  id: string;
  patientId: string;
  localOnly: boolean;
  serverId?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  qaReviewedBy?: string;
  qaCompletedAt?: string;
  businessStatus: BusinessFormStatus;
  syncStatus: UiSyncStatus;
  baseVersion?: number;
  lastSyncedVersion?: number;
  fields: VisitNoteFields;
}

export interface AssessmentFields {
  adlSummary: string;
  woundCheck: string;
  painScore?: number;
  teachingProvided: string;
  followUpNeeds: string;
}

export interface Assessment {
  id: string;
  patientId: string;
  localOnly: boolean;
  serverId?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  qaReviewedBy?: string;
  qaCompletedAt?: string;
  businessStatus: BusinessFormStatus;
  syncStatus: UiSyncStatus;
  baseVersion?: number;
  lastSyncedVersion?: number;
  fields: AssessmentFields;
}

export interface PatientNote {
  id: string;
  patientId: string;
  noteType: PatientNoteType;
  text: string;
  bookmarked: boolean;
  criticalFlag?: boolean;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
  syncStatus: UiSyncStatus;
  baseVersion?: number;
  lastSyncedVersion?: number;
  serverId?: string;
  localOnly?: boolean;
}

export interface SyncQueueItem {
  id: string;
  entityType: EntityType;
  entityId: string;
  mutationType: SyncQueueMutation;
  payload: unknown;
  createdAt: string;
  attempts: number;
  status: SyncQueueItemStatus;
  errorMessage?: string;
}

export interface AuthSession {
  token: string;
  user: User;
  expiresAt: string;
  offlineUnlocked: boolean;
}
