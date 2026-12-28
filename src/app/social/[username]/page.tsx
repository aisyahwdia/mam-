"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ChevronLeft, Lock, UserPlus, UserCheck, Clock } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { LevelBadge } from "@/components/LevelBadge";
import { StarRating } from "@/components/StarRating";
import { getLevelProgress } from "@/lib/levels";
import type { JournalRecord, SocialUserProfile } from "@/lib/types";

export default function SocialUserProfilePage() {
  const params = useParams<{ username: string }>();
  const [profile, setProfile] = useState<SocialUserProfile | null>(null);
  const [journals, setJournals] = useState<JournalRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");

  const loadProfile = useCallback(async () => {
    try {
      const res = await fetch(
        `/api/social/users/${encodeURIComponent(params.username)}`,
        { cache: "no-store" }
      );
      if (!res.ok) {
        setProfile(null);
        return;
      }
      const data = await res.json();
      setProfile(data.profile || null);
      setJournals(data.journals || []);
    } finally {
      setLoading(false);
    }
  }, [params.username]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  async function handleToggleFollow() {
    if (!profile) return;
    setBusy(true);
    setStatusMsg("");
    try {
      const method = profile.isFollowing ? "DELETE" : "POST";
      const res = await fetch("/api/social/follow", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetUserId: profile.id }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg(data.error || "Gagal memperbarui status.");
        return;
      }
      await loadProfile();
    } catch {
      setStatusMsg("Koneksi bermasalah.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <AppShell>
        <div className="max-w-[900px] mx-auto px-5 pt-8">
          <div className="h-64 rounded-[24px] bg-paper-white border-[2px] border-ink-black animate-pulse" />
        </div>
      </AppShell>
    );
  }

  if (!profile) {
    return (
      <AppShell>
        <div className="max-w-[520px] mx-auto px-5 pt-16 text-center space-y-4">
          <img src="/logo.svg" alt="MAM!" className="w-20 h-20 mx-auto" />
          <h1 className="font-display font-bold text-2xl">
            Pengguna tidak ditemukan
          </h1>
          <Link
            href="/social"
            className="inline-block rounded-full bg-ink-black text-paper-white px-5 py-2.5 font-display font-semibold text-sm"
          >
            Kembali ke Social Hub
          </Link>
        </div>
      </AppShell>
    );
  }

  const levelInfo = getLevelProgress(profile.totalPlaces);
  const canViewJournals = profile.isSelf || profile.isMutual;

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
    <AppShell>
      <div className="max-w-[900px] mx-auto px-5 lg:px-9 pt-5 lg:pt-8 space-y-5">
        <header className="flex items-center justify-between gap-3">
          <Link
            href="/social"
            aria-label="Kembali ke Social Hub"
            className="w-10 h-10 rounded-full bg-paper-white border-[1.6px] border-ink-black shadow-ink-sm flex items-center justify-center"
          >
            <ChevronLeft className="w-5 h-5" />
          </Link>
          <span className="font-display font-semibold text-base">
            @{profile.username}
          </span>
          <div className="w-10" />
        </header>

        {statusMsg && (
          <div className="rounded-2xl bg-doodle-yellow border-[1.6px] border-ink-black px-4 py-2.5 font-body font-bold text-xs">
            {statusMsg}
          </div>
        )}

        {/* Profile Card */}
        <section className="rounded-[24px] bg-paper-white border-[2px] border-ink-black shadow-ink-md p-6 flex flex-col items-center gap-3 text-center">
          <img
            src={profile.avatarUrl || "/logo.svg"}
            alt={profile.displayName}
            className="w-24 h-24 rounded-full border-[2px] border-ink-black object-cover bg-paper-canvas"
          />
          <div className="space-y-1">
            <h1 className="font-display font-bold text-2xl leading-tight">
              {profile.displayName}
            </h1>
            <p className="font-body font-bold text-xs text-ink-muted">
              @{profile.username}
            </p>
            <div className="pt-1 flex justify-center">
              <LevelBadge
                level={levelInfo.level}
                badgeName={levelInfo.badgeName}
                icon={levelInfo.icon}
                compact
              />
            </div>
          </div>

          <div className="flex items-center justify-center gap-6 pt-1">
            {[
              [profile.totalPlaces, "Jurnal"],
              [profile.mutualsCount, "Mutual"],
              [profile.followersCount, "Pengikut"],
            ].map(([val, lbl]) => (
              <div key={String(lbl)} className="text-center">
                <div className="font-display font-bold text-xl">{val}</div>
                <div className="font-body font-extrabold text-[10px] text-ink-muted">
                  {lbl}
                </div>
              </div>
            ))}
          </div>

          {!profile.isSelf && (
            <button
              type="button"
              onClick={handleToggleFollow}
              disabled={busy}
              className={`mt-1 inline-flex items-center gap-1.5 rounded-full border-[1.6px] border-ink-black shadow-ink-sm px-5 py-2 font-display font-semibold text-xs disabled:opacity-60 ${
                profile.isMutual
                  ? "bg-doodle-yellow text-ink-black"
                  : profile.isFollowing
                  ? "bg-paper-chip text-ink-black"
                  : "bg-ink-black text-paper-white"
              }`}
            >
              {profile.isMutual ? (
                <>
                  <UserCheck className="w-4 h-4" /> Mutual ✓
                </>
              ) : profile.isFollowing ? (
                <>
                  <Clock className="w-4 h-4" /> Mengikuti
                </>
              ) : (
                <>
                  <UserPlus className="w-4 h-4" />{" "}
                  {profile.isFollowedBy ? "Follback" : "Ikuti"}
                </>
              )}
            </button>
          )}
        </section>

        {/* Journals Grid (Mutual Only) */}
        {!canViewJournals ? (
          <section className="rounded-[22px] bg-paper-white border-[1.8px] border-ink-black shadow-ink-md p-8 text-center space-y-2">
            <div className="w-12 h-12 rounded-full bg-paper-chip border-[1.6px] border-ink-black flex items-center justify-center mx-auto">
              <Lock className="w-5 h-5" />
            </div>
            <h2 className="font-display font-bold text-lg">
              Jurnal Kuliner Terkunci
            </h2>
            <p className="font-body font-bold text-xs text-ink-soft max-w-sm mx-auto">
              Kamu dan @{profile.username} harus saling follow (mutual) untuk melihat
              catatan kuliner satu sama lain.
            </p>
          </section>
        ) : journals.length === 0 ? (
          <section className="rounded-[22px] bg-paper-white border-[1.8px] border-ink-black shadow-ink-md p-8 text-center font-doodle font-bold text-lg text-ink-soft">
            “belum ada catatan makan yang dibagikan.”
          </section>
        ) : (
          <section className="space-y-3">
            <h2 className="font-display font-semibold text-sm tracking-wide">
              JURNAL KULINER ({journals.length})
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {journals.map((item) => {
                const cover = item.payload.photos?.[0]?.url || "/logo.svg";
                return (
                  <Link
                    key={item.id}
                    href={`/journals/${item.id}`}
                    className="group rounded-[20px] bg-paper-white border-[1.8px] border-ink-black shadow-ink-md p-3 space-y-2 hover:translate-y-[-2px] transition-transform"
                  >
                    <div className="h-40 rounded-[14px] overflow-hidden border-[1.5px] border-ink-black bg-paper-canvas">
                      <img
                        src={cover}
                        alt={item.title}
                        className="w-full h-full object-cover photo-comic-bw group-hover:scale-105 transition-transform duration-300"
                      />
                    </div>
                    <div className="space-y-0.5">
                      <h3 className="font-display font-bold text-sm truncate">
                        {item.title}
                      </h3>
                      <div className="flex items-center gap-2 flex-wrap">
                        <StarRating value={item.rating} size="sm" />
                        <span className="font-body font-bold text-[10px] text-ink-muted">
                          {item.category} · {formatDate(item.createdAt)}
                        </span>
                      </div>
                      <p className="font-doodle font-bold text-base text-ink-soft line-clamp-2">
                        “{item.payload.note}”
                      </p>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </AppShell>
  );
}
