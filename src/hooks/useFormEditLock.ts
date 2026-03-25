import { useCallback, useEffect, useMemo, useRef, useState } from "react";

const CHANNEL = "emr-form-edit-lock";

export type LockStatus = "owner" | "foreign_active" | "contested";

function storageKey(formKey: string) {
  return `emr-form-lock:${formKey}`;
}

function tabId(): string {
  const k = "emr-tab-id";
  let id = sessionStorage.getItem(k);
  if (!id) {
    id = crypto.randomUUID();
    sessionStorage.setItem(k, id);
  }
  return id;
}

type LockPayload = { tabId: string; heartbeat: number; formKey: string };

function readLock(formKey: string): LockPayload | null {
  try {
    const raw = localStorage.getItem(storageKey(formKey));
    if (!raw) return null;
    return JSON.parse(raw) as LockPayload;
  } catch {
    return null;
  }
}

function writeLock(formKey: string, payload: LockPayload) {
  localStorage.setItem(storageKey(formKey), JSON.stringify(payload));
}

function clearLock(formKey: string, ownerTab: string) {
  const cur = readLock(formKey);
  if (cur?.tabId === ownerTab) {
    localStorage.removeItem(storageKey(formKey));
  }
}

const STALE_MS = 12_000;

export function useFormEditLock(formKey: string | undefined, enabled: boolean) {
  const idRef = useRef(tabId());
  const [status, setStatus] = useState<LockStatus>("owner");
  const channel = useMemo(() => new BroadcastChannel(CHANNEL), []);

  const acquire = useCallback(() => {
    if (!formKey || !enabled) return;
    const mine = idRef.current;
    const now = Date.now();
    const existing = readLock(formKey);
    if (existing && existing.tabId !== mine && now - existing.heartbeat < STALE_MS) {
      setStatus("foreign_active");
      return;
    }
    writeLock(formKey, { tabId: mine, heartbeat: now, formKey });
    setStatus("owner");
    channel.postMessage({ type: "LOCK", formKey, tabId: mine });
  }, [channel, enabled, formKey]);

  useEffect(() => {
    if (!formKey || !enabled) return;

    acquire();
    const hb = window.setInterval(() => {
      const cur = readLock(formKey);
      const mine = idRef.current;
      if (cur?.tabId === mine) {
        writeLock(formKey, { tabId: mine, heartbeat: Date.now(), formKey });
      } else if (cur && cur.tabId !== mine && Date.now() - cur.heartbeat < STALE_MS) {
        setStatus("foreign_active");
      }
    }, 3000);

    const onStorage = (e: StorageEvent) => {
      if (e.key !== storageKey(formKey)) return;
      const parsed = e.newValue ? (JSON.parse(e.newValue) as LockPayload) : null;
      const mine = idRef.current;
      if (parsed && parsed.tabId !== mine && Date.now() - parsed.heartbeat < STALE_MS) {
        setStatus("foreign_active");
      }
      if (!parsed || parsed.tabId === mine) {
        setStatus("owner");
      }
    };
    window.addEventListener("storage", onStorage);

    const onMsg = (ev: MessageEvent) => {
      const data = ev.data as { type?: string; formKey?: string; tabId?: string };
      if (data?.type === "LOCK" && data.formKey === formKey && data.tabId !== idRef.current) {
        setStatus("contested");
        const existing = readLock(formKey);
        if (existing?.tabId !== idRef.current) {
          setStatus("foreign_active");
        }
      }
      if (data?.type === "RELEASE" && data.formKey === formKey) {
        acquire();
      }
    };
    channel.addEventListener("message", onMsg);

    return () => {
      window.clearInterval(hb);
      window.removeEventListener("storage", onStorage);
      channel.removeEventListener("message", onMsg);
      clearLock(formKey, idRef.current);
      channel.postMessage({ type: "RELEASE", formKey, tabId: idRef.current });
    };
  }, [acquire, channel, enabled, formKey]);

  const releaseSoftly = useCallback(() => {
    if (formKey) clearLock(formKey, idRef.current);
  }, [formKey]);

  return { status, tabId: idRef.current, reassert: acquire, releaseSoftly };
}
