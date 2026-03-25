import { create } from "zustand";

export type ConnectivityState = {
  /** True when mock "network" is available (independent of browser navigator.onLine for demo) */
  isOnline: boolean;
  forceOffline: boolean;
  simulateConflictOnNextSave: boolean;
  simulateSyncFailure: boolean;
  simulateTokenExpired: boolean;
  setForceOffline: (v: boolean) => void;
  setSimulateConflict: (v: boolean) => void;
  setSimulateSyncFailure: (v: boolean) => void;
  setSimulateTokenExpired: (v: boolean) => void;
  /** Effective online: not forced offline and (browser online or we pretend online for demo) */
  effectiveOnline: () => boolean;
};

export const useConnectivityStore = create<ConnectivityState>((set, get) => ({
  isOnline: typeof navigator !== "undefined" ? navigator.onLine : true,
  forceOffline: false,
  simulateConflictOnNextSave: false,
  simulateSyncFailure: false,
  simulateTokenExpired: false,
  setForceOffline: (v) => set({ forceOffline: v }),
  setSimulateConflict: (v) => set({ simulateConflictOnNextSave: v }),
  setSimulateSyncFailure: (v) => set({ simulateSyncFailure: v }),
  setSimulateTokenExpired: (v) => set({ simulateTokenExpired: v }),
  effectiveOnline: () => {
    const s = get();
    if (s.forceOffline) return false;
    return s.isOnline;
  },
}));

if (typeof window !== "undefined") {
  window.addEventListener("online", () => useConnectivityStore.setState({ isOnline: true }));
  window.addEventListener("offline", () => useConnectivityStore.setState({ isOnline: false }));
}
