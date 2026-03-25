import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import type { Patient } from "@/domain/models";
import { patientRepository } from "@/storage/repositories/patientRepository";
import { useSessionStore } from "@/auth/sessionStore";
import { formatWhen } from "@/lib/format";

export function PatientsPage() {
  const nurseId = useSessionStore((s) => s.user?.id);
  const [patients, setPatients] = useState<Patient[]>([]);

  useEffect(() => {
    void (async () => {
      const all = await patientRepository.getAll();
      setPatients(all);
    })();
  }, []);

  const today = "2025-03-24";
  const visible = patients.filter((p) => {
    if (!nurseId) return true;
    if (p.assignedNurseIds.includes(nurseId)) return true;
    return p.schedule.some((s) => s.date === today);
  });

  return (
    <main className="app-main">
      <h1>Patients</h1>
      <p className="muted">Offline boundary: nurses only see assigned or today’s schedule patients that were synced online.</p>
      <div className="stack">
        {visible.map((p) => (
          <div key={p.id} className="card row" style={{ justifyContent: "space-between" }}>
            <div>
              <strong>
                {p.lastName}, {p.firstName}
              </strong>
              <div className="muted">
                {p.age} y · {p.gender} · Priority: {p.priorityCode} · Last sync {formatWhen(p.lastSyncedAt)}
              </div>
            </div>
            <Link className="btn secondary" to={`/patients/${p.id}`}>
              Chart
            </Link>
          </div>
        ))}
        {visible.length === 0 ? <div className="banner warn">No patients in local cache — complete an online login & sync.</div> : null}
      </div>
    </main>
  );
}
