import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import type { Patient } from "@/domain/models";
import { patientRepository } from "@/storage/repositories/patientRepository";
import { visitNoteRepository, assessmentRepository } from "@/storage/repositories/formRepositories";
import { formatWhen, uiSyncLabel } from "@/lib/format";

export function PatientChartPage() {
  const { patientId = "" } = useParams();
  const [patient, setPatient] = useState<Patient | undefined>();
  const [drafts, setDrafts] = useState<{ visits: number; assessments: number }>({ visits: 0, assessments: 0 });

  useEffect(() => {
    void (async () => {
      const p = await patientRepository.get(patientId);
      setPatient(p);
      const vn = await visitNoteRepository.listForPatient(patientId);
      const as = await assessmentRepository.listForPatient(patientId);
      const vis = vn.filter((x) => x.syncStatus !== "synced").length;
      const ass = as.filter((x) => x.syncStatus !== "synced").length;
      setDrafts({ visits: vis, assessments: ass });
    })();
  }, [patientId]);

  if (!patient) {
    return (
      <main className="app-main">
        <p>Patient not available offline. Ensure the chart was previously synced.</p>
        <Link to="/patients">Back</Link>
      </main>
    );
  }

  return (
    <main className="app-main">
      <div className="row" style={{ justifyContent: "space-between", alignItems: "center" }}>
        <div>
          <h1 style={{ marginBottom: 4 }}>
            {patient.lastName}, {patient.firstName}
          </h1>
          <p className="muted" style={{ margin: 0 }}>
            {patient.age} y · {patient.gender} · {patient.priorityCode} · MRN {patient.id}
          </p>
        </div>
        <Link to="/patients" className="btn ghost">
          All patients
        </Link>
      </div>

      {drafts.visits + drafts.assessments > 0 ? (
        <div className="banner warn">
          {drafts.visits ? `${drafts.visits} unsynced visit note(s). ` : ""}
          {drafts.assessments ? `${drafts.assessments} unsynced assessment(s).` : ""}
        </div>
      ) : null}

      <div className="card row" style={{ gap: 8 }}>
        <Link className="btn" to={`/patients/${patientId}/visit-note/new`}>
          New visit note
        </Link>
        <Link className="btn secondary" to={`/patients/${patientId}/assessment/new`}>
          New assessment
        </Link>
        <Link className="btn secondary" to={`/patients/${patientId}/notes`}>
          Notes
        </Link>
      </div>

      <div className="grid-2">
        <section className="card stack">
          <h2>Contact</h2>
          <div>
            <div>{patient.contactInfo.phone}</div>
            {patient.contactInfo.email ? <div>{patient.contactInfo.email}</div> : null}
            <div className="muted">{patient.contactInfo.address}</div>
          </div>
          <h2>Emergency</h2>
          <ul>
            {patient.emergencyContacts.map((e) => (
              <li key={e.phone}>
                {e.name} ({e.relationship}) — {e.phone}
              </li>
            ))}
          </ul>
          <h2>Payor</h2>
          <div>
            {patient.payorInfo.primary} · Member {patient.payorInfo.memberId}
          </div>
        </section>

        <section className="card stack">
          <h2>Diagnoses</h2>
          <ul>
            {patient.diagnoses.map((d) => (
              <li key={d.code}>
                {d.code} — {d.description}
                {d.isPrimary ? " · primary" : ""}
              </li>
            ))}
          </ul>
          <h2>Care team</h2>
          <ul>
            {patient.careTeam.map((c, i) => (
              <li key={i}>
                {c.role}: {c.name}
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="card stack">
        <h2>Medications</h2>
        <ul>
          {patient.medications.map((m, i) => (
            <li key={i}>
              {m.name} {m.dose} {m.frequency} {m.route ?? ""}
            </li>
          ))}
        </ul>
        <h2>Active orders</h2>
        <ul>
          {patient.orders.map((o, i) => (
            <li key={i}>
              {o.description} — {o.status} (since {o.startDate})
            </li>
          ))}
        </ul>
      </section>

      <section className="card stack">
        <h2>Schedule snapshot</h2>
        <ul>
          {patient.schedule.map((s, i) => (
            <li key={i}>
              {s.date} {s.timeWindow} — {s.type}
            </li>
          ))}
        </ul>
      </section>

      <section className="card stack">
        <h2>Active plan of care (read-only)</h2>
        <p style={{ margin: 0 }}>{patient.activePlanOfCareSummary}</p>
      </section>

      <section className="card stack">
        <h2>Recent notes (synced snapshot)</h2>
        <NotesSection patient={patient} />
      </section>

      <PatientFormsSummary patientId={patientId} />
    </main>
  );
}

function NotesSection({ patient }: { patient: Patient }) {
  return (
    <ul>
      {patient.notes.length ? (
        patient.notes.map((n) => (
          <li key={n.id}>
            {formatWhen(n.createdAt)} · {n.createdBy}
            {n.bookmarked ? " · bookmarked" : ""}
            <div className="muted">{n.preview}</div>
          </li>
        ))
      ) : (
        <li className="muted">No chart notes on last snapshot — add operational/chart notes from the Notes tab.</li>
      )}
    </ul>
  );
}

function PatientFormsSummary({ patientId }: { patientId: string }) {
  const [rows, setRows] = useState<{ label: string; sync: string; updated: string; link: string }[]>([]);

  useEffect(() => {
    void (async () => {
      const vn = await visitNoteRepository.listForPatient(patientId);
      const as = await assessmentRepository.listForPatient(patientId);
      const vRows = vn.map((v) => ({
        label: `Visit note ${v.id.slice(0, 8)}`,
        sync: uiSyncLabel(v.syncStatus),
        updated: formatWhen(v.updatedAt),
        link: `/patients/${patientId}/visit-note/${v.id}`,
      }));
      const aRows = as.map((a) => ({
        label: `Assessment ${a.id.slice(0, 8)}`,
        sync: uiSyncLabel(a.syncStatus),
        updated: formatWhen(a.updatedAt),
        link: `/patients/${patientId}/assessment/${a.id}`,
      }));
      setRows([...vRows, ...aRows].sort((a, b) => b.updated.localeCompare(a.updated)));
    })();
  }, [patientId]);

  if (rows.length === 0) return null;

  return (
    <section className="card stack">
      <h2>Documentation on device</h2>
      <table className="table">
        <thead>
          <tr>
            <th>Item</th>
            <th>Sync</th>
            <th>Updated</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.link}>
              <td>{r.label}</td>
              <td>{r.sync}</td>
              <td>{r.updated}</td>
              <td>
                <Link to={r.link}>Open</Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
