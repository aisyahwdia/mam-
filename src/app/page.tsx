"use client";

import React, { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import { Search, MapPin, LayoutGrid } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { SparkleButton } from "@/components/SparkleButton";
import { StarRating } from "@/components/StarRating";
import { LevelBadge } from "@/components/LevelBadge";
import { useOfflineStatus } from "@/components/OfflineProvider";
import { cacheJournalsLocally, getCachedJournals } from "@/lib/offline-db";
import { getClientCache, setClientCache } from "@/lib/client-cache";
import { getLevelProgress } from "@/lib/levels";
import { FOOD_CATEGORIES, type JournalRecord } from "@/lib/types";

export default function JournalFeedPage() {
  const [journals, setJournals] = useState<JournalRecord[]>(
    () => getClientCache<JournalRecord[]>("journals") ?? []
  );
  const [loading, setLoading] = useState(
    () => getClientCache<JournalRecord[]>("journals") === null
  );
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<string>("Semua");
  const [bwMode, setBwMode] = useState(true);
  const { isOnline, pendingCount } = useOfflineStatus();

  useEffect(() => {
    let active = true;
    async function load() {
      const hasCached = getClientCache<JournalRecord[]>("journals") !== null;
      if (!hasCached) setLoading(true);
      try {
        const res = await fetch("/api/journals", { cache: "no-store" });
        if (res.status === 401) {
          if (active) {
            setJournals([]);
            setClientCache("journals", []);
          }
          return;
        }
        if (!res.ok) throw new Error("network");
        const data = await res.json();
        if (active) {
          const list = data.journals || [];
          setJournals(list);
          setClientCache("journals", list);
          cacheJournalsLocally(list);
        }
      } catch {
        const cached = await getCachedJournals();
        if (active) setJournals(cached);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [pendingCount]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return journals.filter((item) => {
      const catOk = category === "Semua" || item.category === category;
      if (!catOk) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.payload.area.toLowerCase().includes(q) ||
        item.payload.note.toLowerCase().includes(q)
      );
    });
  }, [journals, search, category]);

  const totalPhotos = useMemo(
    () => journals.reduce((sum, j) => sum + (j.payload.photos?.length || 1), 0),
    [journals]
  );

  const levelInfo = getLevelProgress(journals.length);

  const formatDate = (iso: string) => {
    try {
      return new Intl.DateTimeFormat("id-ID", {
        day: "2-digit",
        month: "short",
      }).format(new Date(iso));
    } catch {
      return "";
    }
  };

  return (
    <AppShell
      stats={{
        totalPlaces: journals.length,
        totalPhotos,
        level: levelInfo.level,
        monthlyGoal: levelInfo.nextTarget,
      }}
    >
      <div className="max-w-[1160px] mx-auto px-5 lg:px-9 pt-5 lg:pt-8 space-y-5 lg:space-y-6">
        {/* Mobile Top Bar (matches Figma 02!) */}
        <header className="lg:hidden flex items-center justify-between">
          <Link
            href="/profile"
            aria-label="Menu & Profil"
            className="w-10 h-10 rounded-full bg-paper-white border-[1.6px] border-ink-black shadow-ink-sm flex items-center justify-center"
          >
            <LayoutGrid className="w-[18px] h-[18px]" />
          </Link>

          <div className="text-center">
            <div className="inline-flex items-center gap-1.5">
              <img
                src="/logo.svg"
                alt="MAM!"
                className="w-7 h-7 rounded-full border-[1.4px] border-ink-black"
              />
              <span className="font-display font-bold text-[22px] tracking-tight">
                MAM!
              </span>
            </div>
            <div className="font-body font-bold text-[10px] text-ink-soft -mt-1">
              {isOnline ? "catatan makan · synced ✓" : "offline mode · lokal"}
            </div>
          </div>

          <Link
            href="/map"
            aria-label="Buka Peta"
            className="w-10 h-10 rounded-full bg-paper-white border-[1.6px] border-ink-black shadow-ink-sm flex items-center justify-center"
          >
            <MapPin className="w-[18px] h-[18px]" />
          </Link>
        </header>

        {/* Desktop Header (matches Figma 08!) */}
        <header className="hidden lg:flex items-center justify-between gap-4">
          <div>
            <h1 className="font-display font-bold text-[28px] leading-tight">
              Jurnal Kuliner Saya
            </h1>
            <p className="font-body font-bold text-[13px] text-ink-soft">
              {journals.length} tempat dicatat · {totalPhotos} foto tersimpan
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="relative w-64">
              <Search className="w-4 h-4 text-ink-black absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari tempat atau rasa..."
                className="w-full rounded-full bg-paper-white border-[1.6px] border-ink-black pl-9 pr-4 py-2 text-[13px] font-body font-bold placeholder:text-ink-muted focus:outline-none focus:shadow-ink-sm transition-shadow"
              />
            </div>
            <Link href="/new">
              <SparkleButton size="md">CATAT MAKAN</SparkleButton>
            </Link>
          </div>
        </header>

        {/* Mobile Search Bar */}
        <div className="lg:hidden relative">
          <Search className="w-4 h-4 text-ink-black absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari tempat makan atau rasa..."
            className="w-full rounded-full bg-paper-white border-[1.6px] border-ink-black pl-10 pr-4 py-2.5 text-[13px] font-body font-bold placeholder:text-ink-muted focus:outline-none focus:shadow-ink-sm"
          />
        </div>

        {/* Category Filter Pills + Mode Toggle */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
            {["Semua", ...FOOD_CATEGORIES].map((cat) => {
              const active = category === cat;
              const count =
                cat === "Semua"
                  ? journals.length
                  : journals.filter((j) => j.category === cat).length;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`shrink-0 rounded-full px-3.5 py-1.5 border-[1.5px] border-ink-black font-body font-bold text-xs transition-all ${
                    active
                      ? "bg-ink-black text-paper-white shadow-ink-sm"
                      : "bg-paper-white text-ink-black hover:bg-paper-chip"
                  }`}
                >
                  {cat} {count > 0 ? `(${count})` : ""}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setBwMode((v) => !v)}
            className="hidden sm:inline-flex shrink-0 items-center rounded-full px-3 py-1.5 border-[1.5px] border-ink-black bg-doodle-yellow font-body font-extrabold text-[11px] shadow-ink-sm"
          >
            Mode: {bwMode ? "B&W Comic" : "Warna Asli"}
          </button>
        </div>

        {/* Mobile RPG Mission Card */}
        <section className="lg:hidden rounded-[20px] bg-paper-white border-[1.8px] border-ink-black shadow-ink-md p-4 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display font-semibold text-[15px]">
              Misi Level Berikutnya
            </h2>
            <LevelBadge
              level={levelInfo.level}
              badgeName={levelInfo.badgeName}
              icon={levelInfo.icon}
              compact
            />
          </div>
          <div className="w-full h-3 rounded-full bg-paper-canvas border-[1.5px] border-ink-black p-[2px]">
            <div
              className="h-full rounded-full bg-ink-black transition-all"
              style={{ width: `${levelInfo.progressPct}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[11px] font-body font-bold">
            <span className="text-ink-soft">{levelInfo.badgeName}</span>
            <span className="text-ink-muted">
              {levelInfo.isMaxLevel
                ? `${journals.length} tempat (MAX)`
                : `${journals.length} / ${levelInfo.nextTarget} tempat`}
            </span>
          </div>
        </section>

        {/* Journal Cards Grid (Mobile stacked horizontal / Desktop 3-col bento!) */}
        {loading ? (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 lg:gap-5">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-32 lg:h-72 rounded-[22px] bg-paper-white border-[1.8px] border-ink-black animate-pulse"
              />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-[24px] bg-paper-white border-[1.8px] border-ink-black shadow-ink-md p-10 text-center space-y-3">
            <img
              src="/logo.svg"
              alt="Empty state"
              className="w-20 h-20 mx-auto rounded-full border-[1.5px] border-ink-black"
            />
            <p className="font-display font-semibold text-lg">
              Belum ada catatan di sini
            </p>
            <p className="font-doodle font-bold text-lg text-ink-soft">
              “yuk catat tempat makan enak pertamamu!”
            </p>
            <Link href="/new" className="inline-block pt-2">
              <SparkleButton size="md">CATAT MAKAN</SparkleButton>
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-3.5 lg:gap-5">
            {filtered.map((item) => {
              const cover = item.payload.photos?.[0]?.url || "/logo.svg";
              const photoCount = item.payload.photos?.length || 1;
              return (
                <Link
                  key={item.id}
                  href={`/journals/${item.id}`}
                  className="group flex lg:flex-col items-center lg:items-stretch gap-3.5 p-3 lg:p-3.5 rounded-[20px] lg:rounded-[22px] bg-paper-white border-[1.8px] border-ink-black shadow-ink-md hover:translate-y-[-2px] hover:shadow-ink-lg transition-all"
                >
                  {/* Thumbnail */}
                  <div className="relative w-[78px] h-[78px] lg:w-full lg:h-[164px] shrink-0 rounded-[14px] overflow-hidden bg-paper-canvas border-[1.5px] border-ink-black">
                    <img
                      src={cover}
                      alt={item.title}
                      className={`w-full h-full object-cover transition-transform duration-300 group-hover:scale-105 ${
                        bwMode ? "photo-comic-bw" : ""
                      }`}
                    />
                    {photoCount > 1 && (
                      <span className="absolute bottom-1.5 right-1.5 rounded-full bg-ink-black text-paper-white px-2 py-0.5 font-body font-bold text-[10px]">
                        {photoCount} foto
                      </span>
                    )}
                  </div>

                  {/* Info */}
                  <div className="min-w-0 flex-1 flex flex-col gap-0.5 lg:gap-1">
                    <h3 className="font-display font-semibold text-[16px] lg:text-[17px] leading-snug truncate">
                      {item.title}
                    </h3>
                    <div className="flex items-center gap-2 flex-wrap">
                      <StarRating value={item.rating} size="sm" />
                      <span className="text-[11px] font-body font-bold text-ink-soft">
                        · {item.category}
                      </span>
                    </div>
                    <p className="font-doodle font-bold text-[16px] lg:text-[17px] text-ink-soft leading-tight truncate lg:line-clamp-2 lg:whitespace-normal">
                      “{item.payload.note}”
                    </p>
                    <p className="font-body font-bold text-[10px] lg:text-[11px] text-ink-muted mt-0.5">
                      {[
                        item.payload.area,
                        formatDate(item.createdAt),
                        item.payload.menuItems && item.payload.menuItems.length > 0
                          ? `${item.payload.menuItems.length} menu`
                          : "",
                        item.payload.distanceLabel || "",
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}
