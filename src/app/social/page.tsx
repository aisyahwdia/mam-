"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { Search, Users, UserPlus, UserCheck, Clock } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { StarRating } from "@/components/StarRating";
import type { SocialFeedItem, SocialUserProfile } from "@/lib/types";

export default function SocialHubPage() {
  const [tab, setTab] = useState<"feed" | "mutuals">("feed");
  const [query, setQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SocialUserProfile[]>([]);
  const [searching, setSearching] = useState(false);

  const [mutuals, setMutuals] = useState<SocialUserProfile[]>([]);
  const [pendingFollowers, setPendingFollowers] = useState<SocialUserProfile[]>([]);
  const [followingOnly, setFollowingOnly] = useState<SocialUserProfile[]>([]);
  const [feed, setFeed] = useState<SocialFeedItem[]>([]);
  const [loadingHub, setLoadingHub] = useState(true);
  const [statusMsg, setStatusMsg] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadHub = useCallback(async () => {
    try {
      const res = await fetch("/api/social", { cache: "no-store" });
      if (res.status === 401) {
        setStatusMsg("Silakan masuk akun untuk menggunakan Social Hub.");
        return;
      }
      if (!res.ok) return;
      const data = await res.json();
      setMutuals(data.mutuals || []);
      setPendingFollowers(data.pendingFollowers || []);
      setFollowingOnly(data.followingOnly || []);
      setFeed(data.feed || []);
    } finally {
      setLoadingHub(false);
    }
  }, []);

  useEffect(() => {
    loadHub();
  }, [loadHub]);

  // Debounced user search
  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setSearchResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(
          `/api/social/search?q=${encodeURIComponent(trimmed)}`,
          { cache: "no-store" }
        );
        if (!res.ok) return;
        const data = await res.json();
        setSearchResults(data.users || []);
      } finally {
        setSearching(false);
      }
    }, 280);
    return () => clearTimeout(timer);
  }, [query]);

  async function handleToggleFollow(profile: SocialUserProfile) {
    setBusyId(profile.id);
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
        setStatusMsg(data.error || "Gagal memperbarui status pertemanan.");
        return;
      }
      if (method === "POST") {
        setStatusMsg(
          data.isMutual
            ? `Sekarang kamu dan @${profile.username} sudah mutual! 🎉`
            : `Berhasil mengikuti @${profile.username}. Tunggu follback untuk melihat jurnalnya.`
        );
      } else {
        setStatusMsg(`Berhenti mengikuti @${profile.username}.`);
      }

      // Refresh search results + hub
      setSearchResults((prev) =>
        prev.map((u) =>
          u.id === profile.id
            ? {
                ...u,
                isFollowing: method === "POST",
                isMutual: Boolean(data.isMutual),
              }
            : u
        )
      );
      await loadHub();
    } catch {
      setStatusMsg("Koneksi bermasalah. Coba lagi nanti.");
    } finally {
      setBusyId(null);
    }
  }

  function renderFollowButton(profile: SocialUserProfile) {
    const busy = busyId === profile.id;
    if (profile.isMutual) {
      return (
        <button
          type="button"
          onClick={() => handleToggleFollow(profile)}
          disabled={busy}
          className="inline-flex items-center gap-1 rounded-full bg-doodle-yellow border-[1.5px] border-ink-black px-3 py-1 font-body font-extrabold text-[11px] shrink-0 disabled:opacity-60"
        >
          <UserCheck className="w-3.5 h-3.5" />
          Mutual ✓
        </button>
      );
    }
    if (profile.isFollowing) {
      return (
        <button
          type="button"
          onClick={() => handleToggleFollow(profile)}
          disabled={busy}
          className="inline-flex items-center gap-1 rounded-full bg-paper-chip border-[1.5px] border-ink-black px-3 py-1 font-body font-extrabold text-[11px] shrink-0 disabled:opacity-60"
        >
          <Clock className="w-3.5 h-3.5" />
          Mengikuti
        </button>
      );
    }
    return (
      <button
        type="button"
        onClick={() => handleToggleFollow(profile)}
        disabled={busy}
        className="inline-flex items-center gap-1 rounded-full bg-ink-black text-paper-white border-[1.5px] border-ink-black px-3 py-1 font-body font-extrabold text-[11px] shrink-0 disabled:opacity-60"
      >
        <UserPlus className="w-3.5 h-3.5" />
        {profile.isFollowedBy ? "Follback" : "Ikuti"}
      </button>
    );
  }

  function renderUserCard(profile: SocialUserProfile) {
    return (
      <div
        key={profile.id}
        className="flex items-center justify-between gap-3 rounded-[18px] bg-paper-white border-[1.7px] border-ink-black shadow-ink-sm p-3.5"
      >
        <Link
          href={`/social/${profile.username}`}
          className="flex items-center gap-3 min-w-0 flex-1"
        >
          <img
            src={profile.avatarUrl || "/logo.svg"}
            alt={profile.displayName}
            className="w-11 h-11 rounded-full border-[1.5px] border-ink-black object-cover bg-paper-canvas shrink-0"
          />
          <div className="min-w-0">
            <p className="font-display font-bold text-sm truncate">
              {profile.displayName}
            </p>
            <p className="font-body font-bold text-[11px] text-ink-muted truncate">
              @{profile.username} · Lv. {profile.level} · {profile.totalPlaces} tempat
            </p>
          </div>
        </Link>
        {renderFollowButton(profile)}
      </div>
    );
  }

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
      <div className="max-w-[960px] mx-auto px-5 lg:px-9 pt-5 lg:pt-8 space-y-5">
        <header className="space-y-1">
          <div className="inline-flex items-center gap-2">
            <Users className="w-6 h-6 stroke-[2.2]" />
            <h1 className="font-display font-bold text-2xl lg:text-[28px]">
              Social Hub
            </h1>
          </div>
          <p className="font-body font-bold text-xs lg:text-[13px] text-ink-soft">
            Mutualan dengan teman untuk saling intip jurnal kuliner &amp; rekomendasi makan!
          </p>
        </header>

        {/* Search Users */}
        <section className="space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 text-ink-black absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari teman pakai username atau nama..."
              className="w-full rounded-full bg-paper-white border-[1.7px] border-ink-black pl-10 pr-4 py-2.5 text-sm font-body font-bold placeholder:text-ink-muted focus:outline-none focus:shadow-ink-sm"
            />
          </div>

          {statusMsg && (
            <div className="rounded-2xl bg-doodle-yellow border-[1.6px] border-ink-black px-4 py-2.5 font-body font-bold text-xs">
              {statusMsg}
            </div>
          )}

          {query.trim().length > 0 && (
            <div className="space-y-2">
              <div className="font-body font-extrabold text-[11px] text-ink-muted uppercase tracking-wide">
                {searching ? "Mencari..." : `Hasil pencarian (${searchResults.length})`}
              </div>
              {!searching && searchResults.length === 0 ? (
                <div className="rounded-[18px] bg-paper-white border-[1.6px] border-ink-black p-4 text-center font-body font-bold text-xs text-ink-muted">
                  Pengguna dengan kata kunci “{query.trim()}” tidak ditemukan.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {searchResults.map(renderUserCard)}
                </div>
              )}
            </div>
          )}
        </section>

        {/* Tabs */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTab("feed")}
            className={`rounded-full px-4 py-1.5 border-[1.6px] border-ink-black font-display font-semibold text-xs transition-all ${
              tab === "feed"
                ? "bg-doodle-yellow shadow-ink-sm"
                : "bg-paper-white"
            }`}
          >
            Feed Mutual ({feed.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("mutuals")}
            className={`rounded-full px-4 py-1.5 border-[1.6px] border-ink-black font-display font-semibold text-xs transition-all ${
              tab === "mutuals"
                ? "bg-doodle-yellow shadow-ink-sm"
                : "bg-paper-white"
            }`}
          >
            Mutual &amp; Pengikut ({mutuals.length + pendingFollowers.length})
          </button>
        </div>

        {/* Tab Content */}
        {loadingHub ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[1, 2].map((i) => (
              <div
                key={i}
                className="h-36 rounded-[20px] bg-paper-white border-[1.8px] border-ink-black animate-pulse"
              />
            ))}
          </div>
        ) : tab === "feed" ? (
          feed.length === 0 ? (
            <div className="rounded-[24px] bg-paper-white border-[1.8px] border-ink-black shadow-ink-md p-10 text-center space-y-2">
              <img
                src="/logo.svg"
                alt="MAM!"
                className="w-16 h-16 mx-auto rounded-full border-[1.5px] border-ink-black"
              />
              <p className="font-display font-semibold text-lg">
                Feed mutual masih kosong
              </p>
              <p className="font-doodle font-bold text-base text-ink-soft">
                “cari username temanmu di atas &amp; saling follow biar jadi mutual!”
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {feed.map(({ journal, author }) => {
                const cover = journal.payload.photos?.[0]?.url || "/logo.svg";
                return (
                  <article
                    key={journal.id}
                    className="rounded-[22px] bg-paper-white border-[1.8px] border-ink-black shadow-ink-md overflow-hidden flex flex-col"
                  >
                    <Link
                      href={`/social/${author.username}`}
                      className="flex items-center gap-2.5 px-4 py-3 border-b-[1.5px] border-dashed border-ink-black/25 hover:bg-paper-canvas"
                    >
                      <img
                        src={author.avatarUrl || "/logo.svg"}
                        alt={author.displayName}
                        className="w-8 h-8 rounded-full border-[1.4px] border-ink-black object-cover bg-paper-canvas"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="font-display font-bold text-xs truncate">
                          {author.displayName}
                        </p>
                        <p className="font-body font-bold text-[10px] text-ink-muted truncate">
                          @{author.username} · Lv. {author.level} · {formatDate(journal.createdAt)}
                        </p>
                      </div>
                    </Link>

                    <Link
                      href={`/journals/${journal.id}`}
                      className="p-3.5 space-y-2.5 flex-1 hover:bg-paper-canvas/40 transition-colors"
                    >
                      <div className="h-44 rounded-[14px] overflow-hidden border-[1.5px] border-ink-black bg-paper-canvas">
                        <img
                          src={cover}
                          alt={journal.title}
                          className="w-full h-full object-cover photo-comic-bw"
                        />
                      </div>
                      <div className="space-y-1">
                        <h3 className="font-display font-bold text-base leading-snug truncate">
                          {journal.title}
                        </h3>
                        <div className="flex items-center gap-2 flex-wrap">
                          <StarRating value={journal.rating} size="sm" />
                          <span className="font-body font-bold text-[11px] text-ink-soft">
                            · {journal.category}
                          </span>
                        </div>
                        <p className="font-doodle font-bold text-base text-ink-soft line-clamp-2">
                          “{journal.payload.note}”
                        </p>
                      </div>
                    </Link>
                  </article>
                );
              })}
            </div>
          )
        ) : (
          <div className="space-y-5">
            {pendingFollowers.length > 0 && (
              <section className="space-y-2.5">
                <h2 className="font-display font-semibold text-sm tracking-wide">
                  PERMINTAAN FOLLBACK ({pendingFollowers.length})
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {pendingFollowers.map(renderUserCard)}
                </div>
              </section>
            )}

            <section className="space-y-2.5">
              <h2 className="font-display font-semibold text-sm tracking-wide">
                DAFTAR MUTUAL ({mutuals.length})
              </h2>
              {mutuals.length === 0 ? (
                <div className="rounded-[18px] bg-paper-white border-[1.6px] border-ink-black p-5 text-center font-body font-bold text-xs text-ink-muted">
                  Belum ada mutual. Ikuti teman dan minta mereka follback!
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {mutuals.map(renderUserCard)}
                </div>
              )}
            </section>

            {followingOnly.length > 0 && (
              <section className="space-y-2.5">
                <h2 className="font-display font-semibold text-sm tracking-wide">
                  MENUNGGU FOLLBACK ({followingOnly.length})
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {followingOnly.map(renderUserCard)}
                </div>
              </section>
            )}
          </div>
        )}
      </div>
    </AppShell>
  );
}
