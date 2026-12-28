"use client";

import React, { useEffect, useState, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Camera, LogOut, RefreshCw, RotateCcw } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { LevelBadge } from "@/components/LevelBadge";
import { useOfflineStatus } from "@/components/OfflineProvider";
import { clearClientCache, getClientCache, setClientCache } from "@/lib/client-cache";
import { clearOfflineUserData } from "@/lib/offline-db";
import { LEVEL_TIERS, getLevelProgress } from "@/lib/levels";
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
  monthlyGoal: 10,
};

async function compressAvatar(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const size = 320;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas tidak tersedia"));
          return;
        }
        const side = Math.min(img.width, img.height);
        const sx = (img.width - side) / 2;
        const sy = (img.height - side) / 2;
        ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
        resolve(canvas.toDataURL("image/jpeg", 0.8));
      };
      img.onerror = reject;
      img.src = String(reader.result);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function ProfileDashboardPage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const { isOnline, pendingCount, isSyncing, currentUser, syncNow, refreshUser } =
    useOfflineStatus();
  const [logs, setLogs] = useState<ActivityLog[]>(
    () => getClientCache<ActivityLog[]>("activityLogs") ?? []
  );
  const [stats, setStats] = useState<StatsData>(
    () => getClientCache<StatsData>("dashboardStats") ?? DEFAULT_STATS
  );
  const [syncMsg, setSyncMsg] = useState("");
  const [avatarMsg, setAvatarMsg] = useState("");
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const displayName = currentUser?.displayName || currentUser?.username || "User";
  const avatarSrc = currentUser?.avatarUrl || "/logo.svg";
  const levelInfo = getLevelProgress(stats.totalPlaces);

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
  }, [pendingCount, refreshUser]);

  async function handleAvatarChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setAvatarMsg("Pilih file gambar (JPG/PNG/WebP).");
      return;
    }
    setUploadingAvatar(true);
    setAvatarMsg("");
    try {
      const dataUrl = await compressAvatar(file);
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ avatarUrl: dataUrl }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAvatarMsg(data.error || "Gagal menyimpan foto profil.");
        return;
      }
      await refreshUser();
      setAvatarMsg("Foto profil berhasil diperbarui ✓");
    } catch {
      setAvatarMsg("Gagal mengunggah foto profil.");
    } finally {
      setUploadingAvatar(false);
    }
  }

  async function handleResetAvatar() {
    setUploadingAvatar(true);
    setAvatarMsg("");
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ avatarUrl: null }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAvatarMsg(data.error || "Gagal mereset foto profil.");
        return;
      }
      await refreshUser();
      setAvatarMsg("Foto profil dikembalikan ke maskot MAM! ✓");
    } catch {
      setAvatarMsg("Gagal mereset foto profil.");
    } finally {
      setUploadingAvatar(false);
    }
  }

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
      <div className="max-w-[700px] mx-auto px-5 pt-5 lg:pt-8 space-y-5">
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

        {/* Foodie Card with Avatar Upload & Mission-Based Level */}
        <section className="rounded-[24px] bg-paper-white border-[2px] border-ink-black shadow-ink-md p-6 flex flex-col items-center gap-3 text-center">
          <div className="relative">
            <img
              src={avatarSrc}
              alt={displayName}
              className="w-24 h-24 rounded-full border-[2px] border-ink-black bg-paper-canvas object-cover"
            />
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleAvatarChange}
              className="sr-only"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploadingAvatar}
              aria-label="Ubah foto profil"
              className="absolute -bottom-1 -right-1 w-9 h-9 rounded-full bg-doodle-yellow border-[1.8px] border-ink-black shadow-ink-sm flex items-center justify-center hover:scale-105 transition-transform disabled:opacity-60"
            >
              <Camera className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-2 flex-wrap justify-center">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploadingAvatar}
              className="rounded-full bg-paper-canvas border-[1.4px] border-ink-black px-3 py-1 font-body font-extrabold text-[10px] hover:bg-doodle-yellow transition-colors disabled:opacity-60"
            >
              {uploadingAvatar ? "Menyimpan..." : "Ganti Foto Profil"}
            </button>
            {currentUser?.avatarUrl && (
              <button
                type="button"
                onClick={handleResetAvatar}
                disabled={uploadingAvatar}
                className="inline-flex items-center gap-1 rounded-full bg-paper-white border-[1.4px] border-ink-black px-3 py-1 font-body font-extrabold text-[10px] hover:bg-paper-chip disabled:opacity-60"
              >
                <RotateCcw className="w-3 h-3" />
                Reset
              </button>
            )}
          </div>

          {avatarMsg && (
            <p className="rounded-full bg-doodle-yellow border-[1.4px] border-ink-black px-3 py-1 font-body font-bold text-[11px]">
              {avatarMsg}
            </p>
          )}

          <div className="space-y-1">
            <h2 className="font-display font-bold text-[26px] leading-tight">
              {displayName}
            </h2>
            {currentUser?.username && (
              <p className="font-body font-bold text-[11px] text-ink-muted">
                @{currentUser.username}
              </p>
            )}
            <div className="pt-1 flex justify-center">
              <LevelBadge
                level={levelInfo.level}
                badgeName={levelInfo.badgeName}
                icon={levelInfo.icon}
                compact
              />
            </div>
            <p className="font-body font-bold text-xs text-ink-soft pt-1">
              {levelInfo.isMaxLevel
                ? `Level Maksimum · ★ ${stats.avgRating}`
                : `${levelInfo.remaining} tempat lagi ke Lv. ${levelInfo.level + 1} · ★ ${stats.avgRating}`}
            </p>
          </div>

          <div className="w-full max-w-[360px] space-y-1">
            <div className="w-full h-3.5 rounded-full bg-paper-white border-[1.8px] border-ink-black p-[2px]">
              <div
                className="h-full rounded-full bg-ink-black transition-all"
                style={{ width: `${levelInfo.progressPct}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[10px] font-body font-extrabold text-ink-muted">
              <span>{stats.totalPlaces} tercatat</span>
              <span>
                {levelInfo.isMaxLevel
                  ? "MAX"
                  : `Target Lv. ${levelInfo.level + 1}: ${levelInfo.nextTarget} tempat`}
              </span>
            </div>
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

        {/* Level Badge Collection */}
        <section className="rounded-[20px] bg-paper-white border-[1.8px] border-ink-black shadow-ink-md p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display font-semibold text-sm tracking-wide">
              KOLEKSI BADGE LEVEL
            </h3>
            <span className="font-body font-extrabold text-[10px] text-ink-muted">
              {levelInfo.level} / {LEVEL_TIERS.length} terbuka
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {LEVEL_TIERS.map((tier) => {
              const unlocked = stats.totalPlaces >= tier.minPlaces;
              const targetLabel =
                tier.minPlaces === 0
                  ? "Badge awal"
                  : unlocked
                  ? `Terbuka (${tier.minPlaces}+ tempat)`
                  : `Misi: ${tier.minPlaces} tempat makan`;
              return (
                <LevelBadge
                  key={tier.level}
                  level={tier.level}
                  badgeName={tier.badgeName}
                  icon={tier.icon}
                  locked={!unlocked}
                  targetLabel={targetLabel}
                />
              );
            })}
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

        {/* Audit Log Card */}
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
