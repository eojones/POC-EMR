import type { Assessment, PatientNote, VisitNote } from "@/domain/models";
import { db } from "../db";

export const visitNoteRepository = {
  async put(note: VisitNote) {
    await db.visitNotes.put(note);
  },
  async delete(id: string) {
    await db.visitNotes.delete(id);
  },
  async get(id: string) {
    return db.visitNotes.get(id);
  },
  async listForPatient(patientId: string) {
    return db.visitNotes.where("patientId").equals(patientId).toArray();
  },
  async all() {
    return db.visitNotes.toArray();
  },
};

export const assessmentRepository = {
  async put(a: Assessment) {
    await db.assessments.put(a);
  },
  async delete(id: string) {
    await db.assessments.delete(id);
  },
  async get(id: string) {
    return db.assessments.get(id);
  },
  async listForPatient(patientId: string) {
    return db.assessments.where("patientId").equals(patientId).toArray();
  },
  async all() {
    return db.assessments.toArray();
  },
};

export const patientNoteRepository = {
  async put(n: PatientNote) {
    await db.patientNotes.put(n);
  },
  async delete(id: string) {
    await db.patientNotes.delete(id);
  },
  async get(id: string) {
    return db.patientNotes.get(id);
  },
  async listForPatient(patientId: string) {
    return db.patientNotes.where("patientId").equals(patientId).toArray();
  },
  async all() {
    return db.patientNotes.toArray();
  },
};
