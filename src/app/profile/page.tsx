"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogOut, RefreshCw } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useOfflineStatus } from "@/components/OfflineProvider";
import { clearClientCache, getClientCache, setClientCache } from "@/lib/client-cache";
import { clearOfflineUserData } from "@/lib/offline-db";
import type { ActivityLog } from "@/lib/types";

interface StatsData {
  totalPlaces: number;
  totalCities: number;
  totalPhotos: number;
  avgRating: number;
  level: number;
  monthlyGoal: number;
}

const DEFAULT_STATS: StatsData = {
  totalPlaces: 0,
  totalCities: 0,
  totalPhotos: 0,
  avgRating: 0,
  level: 1,
  monthlyGoal: 20,
};

export default function ProfileDashboardPage() {
  const router = useRouter();
  const { isOnline, pendingCount, isSyncing, currentUser, syncNow, refreshUser } = useOfflineStatus();
  const [logs, setLogs] = useState<ActivityLog[]>(
    () => getClientCache<ActivityLog[]>("activityLogs") ?? []
  );
  const [stats, setStats] = useState<StatsData>(
    () => getClientCache<StatsData>("dashboardStats") ?? DEFAULT_STATS
  );
  const [syncMsg, setSyncMsg] = useState("");
  const displayName = currentUser?.displayName || currentUser?.username || "User";

  useEffect(() => {
    refreshUser();
    fetch("/api/activity-logs")
      .then(async (r) => {
        if (r.status === 401) {
          setLogs([]);
          setStats(DEFAULT_STATS);
          return;
        }
        if (!r.ok) return;
        const d = await r.json();
        const list = d.logs || [];
        setLogs(list);
        setClientCache("activityLogs", list);
        if (d.stats) {
          setStats(d.stats);
          setClientCache("dashboardStats", d.stats);
        }
      })
      .catch(() => {});
  }, [pendingCount]);

  async function handleSync() {
    const res = await syncNow();
    if (res.synced > 0) {
      setSyncMsg(`${res.synced} jurnal berhasil disinkronkan!`);
    } else if (!isOnline) {
      setSyncMsg("Sedang offline — data tetap aman di IndexedDB.");
    } else {
      setSyncMsg("Semua jurnal sudah tersinkron ✓");
    }
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    clearClientCache();
    await clearOfflineUserData();
    await refreshUser();
    router.push("/login");
  }

  const pct = Math.min(100, Math.round((stats.totalPlaces / stats.monthlyGoal) * 100));

  const formatAgo = (iso: string) => {
    const diffMin = Math.floor((Date.now() - new Date(iso).getTime()) / 60_000);
    if (diffMin < 1) return "baru saja";
    if (diffMin < 60) return `${diffMin} mnt lalu`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr} jam lalu`;
    return `${Math.floor(diffHr / 24)} hari lalu`;
  };

  return (
    <AppShell stats={stats}>
      <div className="max-w-[680px] mx-auto px-5 pt-5 lg:pt-8 space-y-5">
        {/* Header */}
        <header className="flex items-center justify-between">
          <h1 className="font-display font-bold text-xl lg:text-2xl">
            JURNAL SAYA
          </h1>
          <div className="flex items-center gap-2">
            <Link
              href="/login"
              className="rounded-full bg-paper-white border-[1.5px] border-ink-black shadow-ink-sm px-3 py-1.5 font-body font-bold text-xs"
            >
              Akun
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              aria-label="Keluar"
              className="w-10 h-10 rounded-full bg-paper-white border-[1.6px] border-ink-black shadow-ink-sm flex items-center justify-center"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Paladin-style Foodie Card (Direct homage to Ref 1 & Figma 06!) */}
        <section className="rounded-[24px] bg-paper-white border-[2px] border-ink-black shadow-ink-md p-6 flex flex-col items-center gap-3 text-center">
          <img
            src="/logo.svg"
            alt={displayName}
            className="w-24 h-24 rounded-full border-[2px] border-ink-black bg-paper-canvas"
          />
          <div>
            <h2 className="font-display font-bold text-[26px] leading-tight">
              {displayName}
            </h2>
            {currentUser?.username && (
              <p className="font-body font-bold text-[11px] text-ink-muted">
                @{currentUser.username}
              </p>
            )}
            <p className="font-body font-bold text-xs text-ink-soft mt-0.5">
              lv. {stats.level} ({stats.totalPlaces} / {stats.monthlyGoal} ulasan kuliner · ★ {stats.avgRating})
            </p>
          </div>

          <div className="w-full max-w-[340px] h-3.5 rounded-full bg-paper-white border-[1.8px] border-ink-black p-[2px]">
            <div
              className="h-full rounded-full bg-ink-black transition-all"
              style={{ width: `${pct}%` }}
            />
          </div>

          {/* 3 Circular Stats */}
          <div className="flex items-center justify-center gap-6 pt-2">
            {[
              [stats.totalPlaces, "Tempat"],
              [stats.totalCities, "Kota"],
              [stats.totalPhotos, "Foto"],
            ].map(([val, lbl]) => (
              <div key={String(lbl)} className="flex flex-col items-center gap-1.5">
                <div className="w-[64px] h-[64px] rounded-full bg-paper-canvas border-[1.8px] border-ink-black shadow-ink-sm flex items-center justify-center font-display font-bold text-[22px]">
                  {val}
                </div>
                <span className="font-body font-extrabold text-[11px] text-ink-soft">
                  {lbl}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* Sync Queue Card */}
        <section className="rounded-[20px] bg-doodle-yellow border-[1.8px] border-ink-black shadow-ink-sm p-4 flex items-center justify-between gap-3">
          <div>
            <h3 className="font-display font-semibold text-[15px]">
              Status Sinkronisasi Offline
            </h3>
            <p className="font-body font-bold text-[11px]">
              {syncMsg ||
                (isOnline
                  ? `IndexedDB · ${
                      pendingCount > 0
                        ? `${pendingCount} draft menunggu sinkronisasi`
                        : `Semua ${stats.totalPlaces} jurnal tersimpan ✓`
                    }`
                  : `Mode Offline · ${pendingCount} draft antre di perangkat`)}
            </p>
          </div>
          <button
            type="button"
            onClick={handleSync}
            disabled={isSyncing}
            className="inline-flex items-center gap-1.5 rounded-full bg-paper-white border-[1.6px] border-ink-black px-3.5 py-1.5 font-display font-bold text-xs shadow-ink-sm"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? "animate-spin" : ""}`} />
            SYNC
          </button>
        </section>

        {/* Audit Log Card (PRD Fase 5!) */}
        <section className="rounded-[20px] bg-paper-white border-[1.8px] border-ink-black shadow-ink-md p-5 space-y-3">
          <h3 className="font-display font-semibold text-sm tracking-wide">
            RIWAYAT AKTIVITAS
          </h3>
          {logs.length === 0 ? (
            <p className="font-body font-semibold text-xs text-ink-muted">
              Belum ada aktivitas tercatat.
            </p>
          ) : (
            <ul className="space-y-2.5">
              {logs.slice(0, 8).map((log) => (
                <li
                  key={log.id}
                  className="flex items-center justify-between gap-3 text-xs font-body"
                >
                  <span className="font-bold text-ink-black truncate">
                    • {log.actionName}
                  </span>
                  <span className="font-bold text-ink-muted shrink-0 text-[10px]">
                    {formatAgo(log.createdAt)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </AppShell>
  );
}
