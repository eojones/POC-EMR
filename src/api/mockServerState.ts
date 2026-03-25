import type { Assessment, Patient, PatientNote, Task, VisitNote } from "@/domain/models";
import { seedPatients, seedTasks } from "./seedData";

/** In-memory system of record for the mock API — includes version counters for optimistic locking */

type ServerEntity =
  | { kind: "visit_note"; data: VisitNote; version: number }
  | { kind: "assessment"; data: Assessment; version: number }
  | { kind: "patient_note"; data: PatientNote; version: number };

function clone<T>(x: T): T {
  return structuredClone(x);
}

class MockServerState {
  patients: Map<string, Patient> = new Map();
  tasks: Map<string, Task> = new Map();
  entities: Map<string, ServerEntity> = new Map();
  nextVersion = 100;

  resetFromSeed() {
    this.patients = new Map(seedPatients.map((p) => [p.id, clone(p)]));
    this.tasks = new Map(seedTasks.map((t) => [t.id, clone(t)]));
    this.entities.clear();
    this.nextVersion = 100;
  }

  bumpVersion(): number {
    this.nextVersion += 1;
    return this.nextVersion;
  }
}

export const mockServerState = new MockServerState();
mockServerState.resetFromSeed();
