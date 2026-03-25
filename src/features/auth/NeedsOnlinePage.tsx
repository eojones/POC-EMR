import { Link } from "react-router-dom";

export function NeedsOnlinePage() {
  return (
    <main className="app-main">
      <h1>Online setup required</h1>
      <p className="muted">
        This device has not completed an initial sync. Connect to the network, disable <kbd>Force offline</kbd>, and sign in again to
        download your assigned patient boundary into IndexedDB.
      </p>
      <div className="card">
        <Link to="/login" className="btn" style={{ display: "inline-block" }}>
          Go to login
        </Link>
      </div>
    </main>
  );
}
