"use client";

import Dexie, { type EntityTable } from "dexie";
import type { JournalRecord } from "./types";

export interface OfflineDraft {
  id?: number;
  tempId: string;
  payload: {
    title: string;
    category: string;
    rating: number;
    latitude: number;
    longitude: number;
    area: string;
    address: string;
    city: string;
    pricePerPortion: string;
    note: string;
    stats: { taste: number; ambience: number; value: number };
    photos: { id: string; url: string; caption?: string }[];
  };
  createdAt: string;
  syncStatus: "pending" | "failed";
}

class MamOfflineDatabase extends Dexie {
  cachedJournals!: EntityTable<JournalRecord, "id">;
  syncQueue!: EntityTable<OfflineDraft, "id">;

  constructor() {
    super("mam_food_diary_db");
    this.version(1).stores({
      cachedJournals: "id, category, updatedAt",
      syncQueue: "++id, tempId, syncStatus, createdAt",
    });
  }
}

export const offlineDb = typeof window !== "undefined" ? new MamOfflineDatabase() : null;

const DRAFT_STORAGE_KEY = "mam_journal_draft_v1";

export function saveFormDraft(draft: Record<string, unknown>) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
  } catch {
    // Ignore quota errors on draft storage
  }
}

export function loadFormDraft<T>(): T | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function clearFormDraft() {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(DRAFT_STORAGE_KEY);
  } catch {
    // noop
  }
}

export async function cacheJournalsLocally(records: JournalRecord[]) {
  if (!offlineDb) return;
  try {
    await offlineDb.cachedJournals.clear();
    await offlineDb.cachedJournals.bulkPut(records);
  } catch {
    // noop
  }
}

export async function getCachedJournals(): Promise<JournalRecord[]> {
  if (!offlineDb) return [];
  try {
    return await offlineDb.cachedJournals.orderBy("updatedAt").reverse().toArray();
  } catch {
    return [];
  }
}

export async function enqueueOfflineJournal(draft: Omit<OfflineDraft, "id" | "syncStatus">) {
  if (!offlineDb) return;
  await offlineDb.syncQueue.add({ ...draft, syncStatus: "pending" });
}

export async function getPendingSyncCount(): Promise<number> {
  if (!offlineDb) return 0;
  try {
    return await offlineDb.syncQueue.count();
  } catch {
    return 0;
  }
}

export async function syncPendingJournals(): Promise<{ synced: number; remaining: number }> {
  if (!offlineDb || (typeof navigator !== "undefined" && !navigator.onLine)) {
    return { synced: 0, remaining: await getPendingSyncCount() };
  }

  const queue = await offlineDb.syncQueue.toArray();
  let synced = 0;

  for (const item of queue) {
    try {
      const res = await fetch("/api/journals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(item.payload),
      });
      if (res.ok && item.id !== undefined) {
        await offlineDb.syncQueue.delete(item.id);
        synced += 1;
      }
    } catch {
      break;
    }
  }

  return { synced, remaining: await getPendingSyncCount() };
}

export async function clearOfflineUserData(): Promise<void> {
  clearFormDraft();
  if (typeof window !== "undefined") {
    try {
      sessionStorage.removeItem("mam_wishlist_notified_ids_v1");
    } catch {
      // noop
    }
    if ("caches" in window) {
      try {
        const keys = await caches.keys();
        await Promise.all(
          keys
            .filter((k) => k.startsWith("mam-diary-"))
            .map((k) => caches.delete(k))
        );
      } catch {
        // noop
      }
    }
  }
  if (offlineDb) {
    try {
      await offlineDb.cachedJournals.clear();
      await offlineDb.syncQueue.clear();
    } catch {
      // noop
    }
  }
}
