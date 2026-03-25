import { create } from "zustand";
import type { User } from "@/domain/models";

const STORAGE_KEY = "emr_poc_session_v1";

type SessionSlice = {
  token: string | null;
  user: User | null;
  expiresAt: string;
  /** True after unlock screen in this browser session */
  offlineUnlocked: boolean;
  setSession: (s: { token: string; user: User; expiresAt: string }) => void;
  clearSession: () => void;
  setOfflineUnlocked: (v: boolean) => void;
  loadFromStorage: () => void;
};

function readStored(): Partial<Pick<SessionSlice, "token" | "user" | "expiresAt">> | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as Partial<Pick<SessionSlice, "token" | "user" | "expiresAt">>;
  } catch {
    return null;
  }
}

function writeStored(token: string | null, user: User | null, expiresAt: string) {
  if (!token || !user) {
    localStorage.removeItem(STORAGE_KEY);
    return;
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ token, user, expiresAt }));
}

/**
 * PoC session model: token persisted after online login.
 * Production would use short-lived tokens, secure storage, and device attestation — see README.
 */
export const useSessionStore = create<SessionSlice>((set) => ({
  token: null,
  user: null,
  expiresAt: new Date(0).toISOString(),
  offlineUnlocked: false,
  setSession: ({ token, user, expiresAt }) => {
    writeStored(token, user, expiresAt);
    set({ token, user, expiresAt });
  },
  clearSession: () => {
    writeStored(null, null, new Date(0).toISOString());
    set({ token: null, user: null, expiresAt: new Date(0).toISOString(), offlineUnlocked: false });
  },
  setOfflineUnlocked: (v) => set({ offlineUnlocked: v }),
  loadFromStorage: () => {
    const s = readStored();
    if (s?.token && s.user && s.expiresAt) {
      set({ token: s.token, user: s.user, expiresAt: s.expiresAt });
    }
  },
}));

export function isSessionTokenValid(): boolean {
  const { token, expiresAt } = useSessionStore.getState();
  if (!token?.startsWith("mock.jwt.")) return false;
  return Date.now() < new Date(expiresAt).getTime();
}
