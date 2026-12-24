"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, Map, Plus, Bookmark, User, WifiOff, RefreshCw } from "lucide-react";
import { useOfflineStatus } from "./OfflineProvider";

interface AppShellProps {
  children: React.ReactNode;
  fullBleed?: boolean;
  stats?: {
    totalPlaces: number;
    totalPhotos: number;
    level: number;
    monthlyGoal: number;
  };
}

export function AppShell({ children, fullBleed = false, stats }: AppShellProps) {
  const pathname = usePathname();
  const { isOnline, pendingCount, isSyncing, currentUser, syncNow } = useOfflineStatus();

  const totalPlaces = stats?.totalPlaces ?? 0;
  const totalPhotos = stats?.totalPhotos ?? 0;
  const level = stats?.level ?? Math.max(1, Math.floor(totalPlaces / 2) + 1);
  const goal = stats?.monthlyGoal ?? 20;
  const progressPct = Math.min(100, Math.round((totalPlaces / goal) * 100));
  const displayName = currentUser?.displayName || currentUser?.username || "User";

  const navItems = [
    { href: "/", label: "Jurnal Makan", icon: BookOpen, active: pathname === "/" || pathname.startsWith("/journals") },
    { href: "/map", label: "Peta Album", icon: Map, active: pathname === "/map" },
    { href: "/wishlist", label: "Wishlist", icon: Bookmark, active: pathname === "/wishlist" },
    { href: "/new", label: "Catat Makan", icon: Plus, active: pathname === "/new" },
    { href: "/profile", label: "Profil & Log", icon: User, active: pathname === "/profile" },
  ];

  return (
    <div className="min-h-screen flex bg-paper-canvas">
      {/* Desktop Persistent Left Comic Sidebar (matching Figma 08–10!) */}
      <aside className="hidden lg:flex w-[256px] shrink-0 flex-col justify-between bg-paper-white border-r-2 border-ink-black p-5 sticky top-0 h-screen z-30">
        <div className="space-y-6">
          <Link href="/" className="flex items-center gap-2.5 group">
            <img
              src="/logo.svg"
              alt="MAM! logo"
              className="w-11 h-11 rounded-full border-[1.5px] border-ink-black transition-transform group-hover:rotate-[-6deg]"
            />
            <div className="leading-tight">
              <div className="font-display font-bold text-2xl tracking-tight text-ink-black">
                MAM!
              </div>
              <div className="font-doodle font-bold text-sm text-ink-soft -mt-1">
                food diary
              </div>
            </div>
          </Link>

          <nav className="space-y-2">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-3 px-3.5 py-2.5 rounded-[14px] font-display text-[15px] transition-all ${
                    item.active
                      ? "bg-doodle-yellow font-semibold text-ink-black border-[1.6px] border-ink-black shadow-ink-sm"
                      : "font-medium text-ink-black border-[1.6px] border-transparent hover:bg-paper-canvas"
                  }`}
                >
                  <Icon className="w-[18px] h-[18px] stroke-[2]" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="space-y-2.5">
          {/* Mini RPG Profile Card */}
          <Link
            href="/profile"
            className="block rounded-2xl bg-paper-canvas border-[1.6px] border-ink-black p-3.5 hover:shadow-ink-sm transition-shadow"
          >
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="font-display font-semibold text-[13px] truncate">
                {displayName}
              </span>
              <span className="font-display font-bold text-[11px] text-ink-soft shrink-0">
                lv. {level}
              </span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-paper-white border-[1.4px] border-ink-black p-[1.5px]">
              <div
                className="h-full rounded-full bg-ink-black transition-all"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <div className="font-body font-bold text-[10px] text-ink-muted mt-1.5">
              {totalPlaces} / {goal} tempat · {totalPhotos} foto
            </div>
          </Link>

          {/* Offline / Sync Status Pill */}
          <button
            type="button"
            onClick={() => syncNow()}
            className={`w-full flex items-center justify-center gap-1.5 rounded-full border-[1.4px] border-ink-black py-1.5 px-3 font-body font-extrabold text-[11px] transition-colors ${
              !isOnline || pendingCount > 0
                ? "bg-doodle-yellow text-ink-black"
                : "bg-paper-chip text-ink-black"
            }`}
          >
            {!isOnline ? (
              <>
                <WifiOff className="w-3.5 h-3.5" />
                <span>Offline Mode ({pendingCount})</span>
              </>
            ) : pendingCount > 0 ? (
              <>
                <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? "animate-spin" : ""}`} />
                <span>Sync {pendingCount} draft</span>
              </>
            ) : (
              <span>IndexedDB · Synced ✓</span>
            )}
          </button>
        </div>
      </aside>

      {/* Main Workspace */}
      <main
        className={`flex-1 min-w-0 ${
          fullBleed ? "h-screen overflow-hidden relative" : "pb-28 lg:pb-10"
        }`}
      >
        {children}
      </main>

      {/* Mobile Floating Circular Bottom Nav (matching Figma 02, 03, 06!) */}
      <nav
        aria-label="Navigasi utama"
        className="lg:hidden fixed bottom-5 left-1/2 -translate-x-1/2 z-[1100] flex items-center gap-3 px-3.5 py-2 rounded-full bg-paper-white border-[1.8px] border-ink-black shadow-ink-md"
      >
        <Link
          href="/"
          aria-label="Jurnal Makan"
          className={`w-[42px] h-[42px] rounded-full flex items-center justify-center border-[1.5px] transition-colors ${
            pathname === "/" || pathname.startsWith("/journals")
              ? "bg-doodle-yellow border-ink-black"
              : "bg-paper-white border-transparent"
          }`}
        >
          <BookOpen className="w-5 h-5 stroke-[2]" />
        </Link>
        <Link
          href="/map"
          aria-label="Peta Album"
          className={`w-[42px] h-[42px] rounded-full flex items-center justify-center border-[1.5px] transition-colors ${
            pathname === "/map"
              ? "bg-doodle-yellow border-ink-black"
              : "bg-paper-white border-transparent"
          }`}
        >
          <Map className="w-5 h-5 stroke-[2]" />
        </Link>
        <Link
          href="/new"
          aria-label="Catat Makan"
          className="w-12 h-12 rounded-full bg-ink-black text-paper-white flex items-center justify-center border-[1.5px] border-ink-black shadow-ink-sm active:translate-y-[1px]"
        >
          <Plus className="w-6 h-6 stroke-[2.5]" />
        </Link>
        <Link
          href="/wishlist"
          aria-label="Wishlist"
          className={`w-[42px] h-[42px] rounded-full flex items-center justify-center border-[1.5px] transition-colors ${
            pathname === "/wishlist"
              ? "bg-doodle-yellow border-ink-black"
              : "bg-paper-white border-transparent"
          }`}
        >
          <Bookmark className="w-5 h-5 stroke-[2]" />
        </Link>
        <Link
          href="/profile"
          aria-label="Profil"
          className={`w-[42px] h-[42px] rounded-full flex items-center justify-center border-[1.5px] transition-colors ${
            pathname === "/profile"
              ? "bg-doodle-yellow border-ink-black"
              : "bg-paper-white border-transparent"
          }`}
        >
          <User className="w-5 h-5 stroke-[2]" />
        </Link>
      </nav>
    </div>
  );
}
