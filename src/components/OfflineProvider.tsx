"use client";

import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { getPendingSyncCount, syncPendingJournals } from "@/lib/offline-db";
import { getClientCache, setClientCache } from "@/lib/client-cache";
import { WishlistProximityNotifier } from "@/components/WishlistProximityNotifier";

export interface CurrentUserInfo {
  id: string;
  username: string;
  displayName: string;
  role: string;
  avatarUrl?: string | null;
}

interface OfflineContextValue {
  isOnline: boolean;
  pendingCount: number;
  isSyncing: boolean;
  currentUser: CurrentUserInfo | null;
  syncNow: () => Promise<{ synced: number; remaining: number }>;
  refreshPending: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const OfflineContext = createContext<OfflineContextValue>({
  isOnline: true,
  pendingCount: 0,
  isSyncing: false,
  currentUser: null,
  syncNow: async () => ({ synced: 0, remaining: 0 }),
  refreshPending: async () => {},
  refreshUser: async () => {},
});

export function useOfflineStatus() {
  return useContext(OfflineContext);
}

export function OfflineProvider({ children }: { children: React.ReactNode }) {
  const [isOnline, setIsOnline] = useState(true);
  const [pendingCount, setPendingCount] = useState(0);
  const [isSyncing, setIsSyncing] = useState(false);
  const [currentUser, setCurrentUser] = useState<CurrentUserInfo | null>(
    () => getClientCache<CurrentUserInfo>("currentUser")
  );

  const refreshUser = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      const user = data?.authenticated && data?.user ? (data.user as CurrentUserInfo) : null;
      setCurrentUser(user);
      setClientCache("currentUser", user);
    } catch {
      // keep cached user when offline
    }
  }, []);

  const refreshPending = useCallback(async () => {
    const count = await getPendingSyncCount();
    setPendingCount(count);
  }, []);

  const syncNow = useCallback(async () => {
    setIsSyncing(true);
    try {
      const result = await syncPendingJournals();
      setPendingCount(result.remaining);
      return result;
    } finally {
      setIsSyncing(false);
    }
  }, []);

  useEffect(() => {
    setIsOnline(typeof navigator !== "undefined" ? navigator.onLine : true);
    refreshPending();
    refreshUser();

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }

    const handleOnline = () => {
      setIsOnline(true);
      syncNow();
      refreshUser();
    };
    const handleOffline = () => {
      setIsOnline(false);
    };
    const handleVisibility = () => {
      if (document.visibilityState === "visible" && navigator.onLine) {
        syncNow();
      }
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [refreshPending, refreshUser, syncNow]);

  return (
    <OfflineContext.Provider
      value={{ isOnline, pendingCount, isSyncing, currentUser, syncNow, refreshPending, refreshUser }}
    >
      {children}
      <WishlistProximityNotifier />
    </OfflineContext.Provider>
  );
}
