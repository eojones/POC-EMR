export function formatWhen(iso: string) {
  try {
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function uiSyncLabel(s: string) {
  switch (s) {
    case "draft_local":
      return "Draft (local)";
    case "ready_to_sync":
      return "Ready to sync";
    case "syncing":
      return "Syncing";
    case "synced":
      return "Synced";
    case "sync_error":
      return "Sync error";
    case "conflict":
      return "Conflict";
    default:
      return s;
  }
}

export function businessStatusLabel(s: string) {
  switch (s) {
    case "not_started":
      return "Not started";
    case "in_progress":
      return "In progress";
    case "in_qa":
      return "In QA";
    case "completed":
      return "Completed (pending server)";
    default:
      return s;
  }
}
