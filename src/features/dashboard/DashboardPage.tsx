import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import type { Task } from "@/domain/models";
import { useSessionStore } from "@/auth/sessionStore";
import { taskRepository } from "@/storage/repositories/taskRepository";
import { patientRepository } from "@/storage/repositories/patientRepository";
import { formatWhen } from "@/lib/format";

export function DashboardPage() {
  const nurseId = useSessionStore((s) => s.user?.id);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [filterType, setFilterType] = useState<string>("all");

  useEffect(() => {
    void (async () => {
      setTasks(await taskRepository.getAll());
    })();
  }, []);

  useEffect(() => {
    void patientRepository.getAll().then((pts) => {
      const map = new Map<string, string>();
      pts.forEach((p) => map.set(p.id, `${p.lastName}, ${p.firstName}`));
      setNameMap(map);
    });
  }, []);

  const [nameMap, setNameMap] = useState<Map<string, string>>(new Map());

  const filtered = tasks.filter((t) => {
    if (nurseId && t.assigneeId !== nurseId) return false;
    if (filterStatus !== "all" && t.status !== filterStatus) return false;
    if (filterType !== "all" && !t.type.toLowerCase().includes(filterType.toLowerCase())) return false;
    return true;
  });

  const sorted = [...filtered].sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  return (
    <main className="app-main">
      <h1>My tasks</h1>
      <p className="muted">Skilled today / overdue emphasis for field routing. Data served from IndexedDB after bootstrap sync.</p>

      <div className="card row" style={{ justifyContent: "flex-start" }}>
        <label>
          Status{" "}
          <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
            <option value="all">All</option>
            <option value="pending">Pending</option>
            <option value="in_progress">In progress</option>
            <option value="completed">Completed</option>
            <option value="overdue">Overdue</option>
          </select>
        </label>
        <label>
          Type contains
          <input
            type="text"
            value={filterType === "all" ? "" : filterType}
            placeholder="e.g. assessment"
            onChange={(e) => setFilterType(e.target.value || "all")}
            style={{ maxWidth: 200 }}
          />
        </label>
      </div>

      <div className="card" style={{ padding: 0 }}>
        <table className="table">
          <thead>
            <tr>
              <th>Patient</th>
              <th>Type</th>
              <th>Due</th>
              <th>Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {sorted.map((t) => {
              const name = nameMap.get(t.patientId) ?? t.patientId;
              const overdue = t.status === "overdue";
              const active = t.status === "in_progress";
              return (
                <tr key={t.id}>
                  <td>
                    <Link to={`/patients/${t.patientId}`}>{name}</Link>
                  </td>
                  <td>{t.type}</td>
                  <td>{formatWhen(t.dueDate)}</td>
                  <td>
                    {overdue ? <span className="tag overdue">Overdue</span> : null}
                    {active ? <span className="tag progress">In progress</span> : null}
                    {!overdue && !active ? <span className="tag">{t.status}</span> : null}
                  </td>
                  <td>
                    <Link to={`/patients/${t.patientId}`}>Open chart</Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </main>
  );
}
