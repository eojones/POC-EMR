import type { Patient } from "@/domain/models";
import { db } from "../db";

export const patientRepository = {
  async upsertMany(patients: Patient[]) {
    await db.patients.bulkPut(patients);
  },
  async getAll(): Promise<Patient[]> {
    return db.patients.toArray();
  },
  async get(id: string): Promise<Patient | undefined> {
    return db.patients.get(id);
  },
  async put(p: Patient) {
    await db.patients.put(p);
  },
};
