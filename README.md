# Skilled Clinical EMR — offline-first PoC

Proof-of-concept **PWA** for **field nurses**: documentation-first workflows, **IndexedDB** as the offline cache, a **sync agent** that replays mutations when online, **multi-tab edit locks**, and a **mock API** with demo toggles for offline, conflicts, sync failures, and token expiry.

**This is not production software.** Real PHI on BYOD requires device management, encryption at rest, audit logging, BAAs, and controls beyond what a browser PoC can provide.

## Folder structure

```text
src/
  app/           App shell, global styles, routing
  domain/        TypeScript domain models (patients, tasks, forms, queue)
  storage/       Dexie (IndexedDB) schema, meta keys, encryption seam, repositories
  sync/          Sync queue helpers + deterministic replay agent
  api/           Mock “server,” seeded data, connectivity / demo toggles
  auth/          Session store (mock JWT), online bootstrap sync
  hooks/         Multi-tab form edit lock (BroadcastChannel + localStorage)
  components/    Shared UI (header, conflict modal)
  features/      Feature routes: auth, dashboard, patients, chart, forms, notes, sync, demo
  lib/           Formatting and small UI helpers
public/          Static assets (favicon)
```

## Run locally

```bash
npm install
npm run dev
```

Open the URL Vite prints (typically `http://localhost:5173`). Use **Log out** to clear the mock session; use devtools Application → Storage to inspect IndexedDB (`emr_poc_v1`).

**Demo PIN (offline unlock):** `1234` — re-opens a cached session after the tab’s in-memory unlock flag is cleared (page reload ends the unlock session in this PoC).

## Architecture (short)

- **UI & routing:** React 18, React Router 6, feature-based folders.
- **Local state:** Zustand for session and connectivity/demo flags; feature components load from repositories.
- **Persistence:** **Dexie** over **IndexedDB** — patients, tasks, forms, notes, sync queue, meta, form-lock metadata table (reserved for extensions).
- **API:** Single module simulating login, CRUD, optimistic concurrency via numeric **version** on the mock server map. No real HTTP server.
- **PWA:** `vite-plugin-pwa` registers a service worker and precaches the app shell (offline **app load**; **data** still comes from IndexedDB).

## Offline strategy

1. **Online login (mandatory first time):** Mock login + `runBootstrapSync()` pulls **assigned / today’s** patients and tasks into IndexedDB and sets `hasCompletedOnlineBootstrap` in meta.
2. **Offline unlock:** After a successful online session, reopening the app requires a **PIN** (PoC stand-in for step-up auth) before reading local PHI.
3. **Read offline:** Only **previously synced** patients and chart snapshots are available (plus any drafts already on device).
4. **Write offline:** Visit notes, assessments, and patient notes **autosave** to IndexedDB. **“Completed”** in the field sets **business** status and **Ready to sync** — not billing-authoritative until the mock server accepts the version.
5. **Reconnect:** The sync agent replays the **queue** in deterministic **creation order**; UI shows pending count, last sync time, and toasts on success/failure/conflict.

## IndexedDB usage

| Table        | Purpose |
|-------------|---------|
| `patients`  | Nurse-boundary patient chart snapshots |
| `tasks`     | Dashboard task list snapshot |
| `visitNotes`, `assessments`, `patientNotes` | Forms & notes with `syncStatus` |
| `syncQueue` | Pending/failed/conflict mutations (id = `q:entityType:entityId` last write wins) |
| `meta`      | `lastFullSyncAt`, `hasCompletedOnlineBootstrap`, etc. |
| `formLocks` | Schema reserved (locks use localStorage + BroadcastChannel for the PoC) |

## Sync strategy

- **Enqueue:** When a document is **ready to sync**, `buildQueueItem` **replaces** any prior row for that entity id (single active mutation per entity).
- **Replay:** `processSyncQueue()` requires **effective online** + valid-enough token; refreshes token when near expiry (mock).
- **Statuses:** `draft_local` → `ready_to_sync` → `syncing` (implicit while processing) → `synced` | `sync_error` | `conflict`.
- **No silent overwrite:** Server applies **version check**; mismatch → **conflict** path updates the local row and queue row; user resolves in the form.

## Conflict handling

- Model: each sync carries **`baseVersion`** (last known server version). Mock server rejects if `baseVersion !== currentVersion` or if the **“Simulate version conflict”** toggle is on.
- UX: **banner** on the form + **modal** showing **local draft** vs **server version** (fetched when online). Options: **Overwrite server** (re-queue with updated base), **Discard local**, **Save local as new draft copy** (new id, clears server linkage).

## Multi-tab locking

- **Mechanism:** `BroadcastChannel("emr-form-edit-lock")` + **localStorage** heartbeats (`emr-form-lock:<formKey>`) with stale detection (~12s).
- **Behavior:** First tab **owns** edit; additional tabs get a **read-only** banner (demo-friendly). Same form key = same `patientId` + `visit|assessment` + document id.

## Security assumptions & limitations (PoC)

- **Mock token** in `localStorage`; **no** real IdP, **no** HIPAA-grade audit trail.
- **IndexedDB is plaintext** here; `src/storage/encryption.ts` is a **deliberate seam** for future Web Crypto / native keystore integration.
- **Offline unlock** is a static PIN — illustrates UX only.
- **PHI on BYOD** in production needs MDM, remote wipe, full-disk encryption, policy, and legal review — called out in code comments and this README.

## Demo scenarios (quick)

1. **Online happy path:** Login → dashboard → patient → visit note → **Mark complete & queue for sync** → watch status **Synced**.
2. **Offline docs:** Login & sync → **Force offline** → open patient → edit visit note + add patient note → see **Draft / Ready to sync** and queue entries.
3. **Reconnect:** Clear **Force offline** → sync runs → **Synced** + last sync updates.
4. **Conflict:** Sync a note online → **Sync center** → **Bump server version** with id → edit locally → sync → **Conflict** → resolve via modal.
5. **Multi-tab:** Open same visit note URL in two tabs → second tab **read-only** warning.

## Tradeoffs (concise)

- **Dexie + manual repositories** instead of a full data layer: faster to read for demos; production might use entities + migrations + encryption.
- **One queue row per entity** simplifies replay; complex workflows might need operation logs or CRDTs.
- **Conflict UX is manual** (no merge): matches “don’t silently overwrite” but doesn’t scale to rich collaborative editing.
- **Service worker** caches shell only; **clinical truth** is still **local queue + mock server** — real backends would add idempotency keys and server-driven merge rules.
