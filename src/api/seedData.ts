import type { Patient, Task, User } from "@/domain/models";

export const DEMO_NURSE: User = {
  id: "nurse-001",
  name: "Alex Rivera, RN",
  role: "field_nurse",
};

export const seedPatients: Patient[] = [
  {
    id: "pat-1001",
    firstName: "Margaret",
    lastName: "Chen",
    age: 78,
    gender: "F",
    contactInfo: {
      phone: "555-0101",
      email: "mchen.family@example.com",
      address: "142 Oak Ln, Springfield",
    },
    emergencyContacts: [
      { name: "David Chen", relationship: "Son", phone: "555-0102" },
    ],
    payorInfo: { primary: "Medicare A/B", memberId: "M123456789" },
    priorityCode: "high_risk",
    diagnoses: [
      { code: "J44.1", description: "COPD with acute exacerbation", isPrimary: true },
      { code: "I50.9", description: "Heart failure, unspecified", isPrimary: false },
    ],
    providers: [
      { name: "Dr. Sam Okonkwo", specialty: "Pulmonology", npi: "1234567890" },
    ],
    careTeam: [
      { role: "RN Case Manager", name: "Jordan Lee" },
      { role: "PT", name: "Morgan Blake" },
    ],
    medications: [
      { name: "Albuterol", dose: "90 mcg", frequency: "Q4H PRN", route: "Inhalation" },
      { name: "Furosemide", dose: "40 mg", frequency: "Daily", route: "PO" },
    ],
    orders: [
      {
        description: "O2 titration PRN to keep SpO2 ≥ 90%",
        type: "Respiratory",
        startDate: "2025-03-01",
        status: "Active",
      },
    ],
    schedule: [
      { date: "2025-03-24", timeWindow: "09:00–11:00", type: "Skilled nursing visit" },
      { date: "2025-03-26", timeWindow: "10:00–12:00", type: "Wound check" },
    ],
    notes: [
      {
        id: "n-1",
        preview: "Patient tolerated last visit well; daughter present.",
        createdAt: "2025-03-20T14:00:00Z",
        createdBy: "Alex Rivera, RN",
        bookmarked: true,
      },
    ],
    activePlanOfCareSummary:
      "Skilled nursing 3x/wk for disease management, medication teaching, and exacerbation monitoring. POC review due 04/15.",
    lastSyncedAt: new Date().toISOString(),
    assignedNurseIds: ["nurse-001"],
  },
  {
    id: "pat-1002",
    firstName: "Robert",
    lastName: "Nguyen",
    age: 65,
    gender: "M",
    contactInfo: {
      phone: "555-0201",
      address: "88 Maple Ave, Springfield",
    },
    emergencyContacts: [{ name: "Linh Nguyen", relationship: "Spouse", phone: "555-0202" }],
    payorInfo: { primary: "Commercial", memberId: "C-998877" },
    priorityCode: "priority",
    diagnoses: [
      { code: "E11.9", description: "Type 2 diabetes mellitus without complications", isPrimary: true },
    ],
    providers: [{ name: "Dr. Priya Nair", specialty: "Internal Med" }],
    careTeam: [{ role: "RN", name: "Alex Rivera, RN" }],
    medications: [
      { name: "Metformin", dose: "1000 mg", frequency: "BID", route: "PO" },
      { name: "Insulin glargine", dose: "20 units", frequency: "QHS", route: "Subcut" },
    ],
    orders: [
      {
        description: "Diabetic foot inspection each visit",
        type: "Nursing",
        startDate: "2025-02-10",
        status: "Active",
      },
    ],
    schedule: [{ date: "2025-03-24", timeWindow: "13:00–15:00", type: "SN visit — insulin management" }],
    notes: [],
    activePlanOfCareSummary: "SN 2x/wk for DM teaching, foot care, and insulin administration per physician order.",
    lastSyncedAt: new Date().toISOString(),
    assignedNurseIds: ["nurse-001"],
  },
];

export const seedTasks: Task[] = [
  {
    id: "task-a",
    patientId: "pat-1001",
    type: "Skilled visit — COPD",
    dueDate: "2025-03-24T12:00:00Z",
    assigneeId: "nurse-001",
    status: "in_progress",
  },
  {
    id: "task-b",
    patientId: "pat-1002",
    type: "Assessment — diabetes",
    dueDate: "2025-03-23T23:59:59Z",
    assigneeId: "nurse-001",
    status: "overdue",
  },
  {
    id: "task-c",
    patientId: "pat-1002",
    type: "Visit note — insulin",
    dueDate: "2025-03-25T18:00:00Z",
    assigneeId: "nurse-001",
    status: "pending",
  },
];
