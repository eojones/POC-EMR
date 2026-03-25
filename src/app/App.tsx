import { useEffect, useState } from "react";
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from "react-router-dom";
import { useSessionStore, isSessionTokenValid } from "@/auth/sessionStore";
import { hasBootstrapCompleted, runBootstrapSync } from "@/auth/bootstrapSync";
import { useConnectivityStore } from "@/api/connectivity";
import { AppHeader } from "@/components/AppHeader";
import { DemoToggles } from "@/features/demo/DemoToggles";
import { LoginPage } from "@/features/auth/LoginPage";
import { OfflineUnlockPage } from "@/features/auth/OfflineUnlockPage";
import { NeedsOnlinePage } from "@/features/auth/NeedsOnlinePage";
import { DashboardPage } from "@/features/dashboard/DashboardPage";
import { PatientsPage } from "@/features/patients/PatientsPage";
import { PatientChartPage } from "@/features/chart/PatientChartPage";
import { VisitNotePage } from "@/features/forms/VisitNotePage";
import { AssessmentPage } from "@/features/forms/AssessmentPage";
import { PatientNotesPage } from "@/features/notes/PatientNotesPage";
import { SyncCenterPage } from "@/features/sync/SyncCenterPage";

function RequireAuth() {
  const location = useLocation();
  if (!isSessionTokenValid()) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  return <Outlet />;
}

function RequireUnlock() {
  const offlineUnlocked = useSessionStore((s) => s.offlineUnlocked);
  const location = useLocation();
  if (!isSessionTokenValid()) {
    return <Navigate to="/login" replace />;
  }
  if (!offlineUnlocked && location.pathname !== "/unlock") {
    return <Navigate to="/unlock" replace />;
  }
  if (offlineUnlocked && location.pathname === "/unlock") {
    return <Navigate to="/" replace />;
  }
  return <Outlet />;
}

function BootstrapGate() {
  const token = useSessionStore((s) => s.token);
  const effectiveOnline = useConnectivityStore((s) => s.effectiveOnline());
  const [ok, setOk] = useState<boolean | null>(null);
  const [blocked, setBlocked] = useState(false);

  useEffect(() => {
    void (async () => {
      if (!token) {
        setOk(true);
        return;
      }
      const boot = await hasBootstrapCompleted();
      if (boot) {
        setBlocked(false);
        setOk(true);
        return;
      }
      if (effectiveOnline) {
        try {
          await runBootstrapSync();
          setBlocked(false);
        } catch {
          setBlocked(true);
        }
      } else {
        setBlocked(true);
      }
      setOk(true);
    })();
  }, [token, effectiveOnline]);

  if (ok === null) {
    return (
      <main className="app-main">
        <p>Checking offline dataset…</p>
      </main>
    );
  }
  if (token && blocked) {
    return <NeedsOnlinePage />;
  }
  return <Outlet />;
}

function ShellLayout() {
  const [demo, setDemo] = useState(false);
  return (
    <div className="app-shell">
      <AppHeader demoOpen={demo} onToggleDemo={() => setDemo((d) => !d)} />
      {demo ? (
        <div className="app-main" style={{ paddingBottom: 0 }}>
          <DemoToggles />
        </div>
      ) : null}
      <Outlet />
    </div>
  );
}

function LoginRedirectIfAuthed() {
  const offlineUnlocked = useSessionStore((s) => s.offlineUnlocked);
  if (isSessionTokenValid() && offlineUnlocked) {
    return <Navigate to="/" replace />;
  }
  if (isSessionTokenValid() && !offlineUnlocked) {
    return <Navigate to="/unlock" replace />;
  }
  return <LoginPage />;
}

export function App() {
  useEffect(() => {
    useSessionStore.getState().loadFromStorage();
  }, []);

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginRedirectIfAuthed />} />
        <Route element={<RequireAuth />}>
          <Route path="/unlock" element={<OfflineUnlockPage />} />
          <Route element={<RequireUnlock />}>
            <Route element={<BootstrapGate />}>
              <Route element={<ShellLayout />}>
                <Route path="/" element={<DashboardPage />} />
                <Route path="/patients" element={<PatientsPage />} />
                <Route path="/patients/:patientId" element={<PatientChartPage />} />
                <Route path="/patients/:patientId/visit-note/:noteId" element={<VisitNotePage />} />
                <Route path="/patients/:patientId/assessment/:assessmentId" element={<AssessmentPage />} />
                <Route path="/patients/:patientId/notes" element={<PatientNotesPage />} />
                <Route path="/sync" element={<SyncCenterPage />} />
              </Route>
            </Route>
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
