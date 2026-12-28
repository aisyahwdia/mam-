"use client";

import React, { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft, Trash2, MapPin, Share2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { StarRating } from "@/components/StarRating";
import { BeRealShareModal } from "@/components/BeRealShareModal";
import type { JournalRecord } from "@/lib/types";

const MiniPinMap = dynamic(() => import("@/components/MiniPinMap"), { ssr: false });

export default function JournalDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [record, setRecord] = useState<JournalRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [bwMode, setBwMode] = useState(true);
  const [activePhotoIdx, setActivePhotoIdx] = useState(0);
  const [deleting, setDeleting] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [username, setUsername] = useState("USER");
  const [isOwner, setIsOwner] = useState(true);
  const [author, setAuthor] = useState<{
    id: string;
    username: string;
    displayName: string;
    avatarUrl?: string | null;
  } | null>(null);

  useEffect(() => {
    fetch(`/api/journals/${params.id}`)
      .then(async (res) => {
        if (!res.ok) return null;
        const data = await res.json();
        return data as {
          journal: JournalRecord;
          isOwner?: boolean;
          author?: {
            id: string;
            username: string;
            displayName: string;
            avatarUrl?: string | null;
          } | null;
        };
      })
      .then((res) => {
        if (res?.journal) {
          setRecord(res.journal);
          setIsOwner(res.isOwner !== false);
          setAuthor(res.author ?? null);
          if (searchParams.get("share") === "1") {
            setShareOpen(true);
          }
        } else {
          setRecord(null);
        }
      })
      .finally(() => setLoading(false));

    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => {
        if (d?.user?.username) setUsername(String(d.user.username).toUpperCase());
      })
      .catch(() => {});
  }, [params.id, searchParams]);

  async function handleDelete() {
    if (!record || !confirm(`Hapus ulasan "${record.title}"?`)) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/journals/${record.id}`, { method: "DELETE" });
      if (res.ok) {
        router.push("/");
        router.refresh();
      }
    } finally {
      setDeleting(false);
    }
  }

  if (loading) {
    return (
      <AppShell>
        <div className="max-w-[780px] mx-auto px-5 pt-8">
          <div className="h-96 rounded-[24px] bg-paper-white border-[2px] border-ink-black animate-pulse" />
        </div>
      </AppShell>
    );
  }

  if (!record) {
    return (
      <AppShell>
        <div className="max-w-[520px] mx-auto px-5 pt-16 text-center space-y-4">
          <img src="/logo.svg" alt="MAM!" className="w-20 h-20 mx-auto" />
          <h1 className="font-display font-bold text-2xl">Ulasan tidak ditemukan</h1>
          <Link
            href="/"
            className="inline-block rounded-full bg-ink-black text-paper-white px-5 py-2.5 font-display font-semibold text-sm"
          >
            Kembali ke Jurnal
          </Link>
        </div>
      </AppShell>
    );
  }

  const photos = record.payload.photos?.length
    ? record.payload.photos
    : [{ id: "fallback", url: "/logo.svg", caption: record.title }];
  const currentPhoto = photos[activePhotoIdx] || photos[0];

  const formattedDate = new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(record.createdAt));

  return (
    <AppShell>
      <div className="max-w-[760px] mx-auto px-5 pt-5 lg:pt-8 space-y-5">
        {/* Top bar (matches Figma 05!) */}
        <header className="flex items-center justify-between">
          <Link
            href="/"
            aria-label="Kembali"
            className="w-10 h-10 rounded-full bg-paper-white border-[1.6px] border-ink-black shadow-ink-sm flex items-center justify-center"
          >
            <ChevronLeft className="w-5 h-5" />
          </Link>
          <span className="font-display font-semibold text-[17px]">
            Detail Ulasan
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShareOpen(true)}
              aria-label="Share kartu BeReal"
              className="w-10 h-10 rounded-full bg-doodle-yellow border-[1.6px] border-ink-black shadow-ink-sm flex items-center justify-center hover:translate-y-[-1px] transition-transform"
            >
              <Share2 className="w-4 h-4" />
            </button>
            {isOwner && (
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleting}
                aria-label="Hapus ulasan"
                className="w-10 h-10 rounded-full bg-paper-white border-[1.6px] border-ink-black shadow-ink-sm flex items-center justify-center hover:bg-doodle-yellow transition-colors disabled:opacity-50"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </header>

        {/* Hero Photo Frame with B&W / Asli toggle */}
        <div className="relative w-full h-[240px] sm:h-[340px] rounded-[24px] overflow-hidden bg-paper-white border-[2px] border-ink-black shadow-ink-md">
          <img
            src={currentPhoto.url}
            alt={currentPhoto.caption || record.title}
            className={`w-full h-full object-cover ${bwMode ? "photo-comic-bw" : ""}`}
          />
          <button
            type="button"
            onClick={() => setBwMode((v) => !v)}
            className="absolute top-3.5 right-3.5 rounded-full bg-paper-white border-[1.5px] border-ink-black shadow-ink-sm px-3 py-1 font-body font-extrabold text-[11px]"
          >
            {bwMode ? "B&W / Asli" : "Asli / B&W"}
          </button>
          <span className="absolute bottom-3.5 left-3.5 rounded-full bg-ink-black text-paper-white px-3 py-1 font-body font-bold text-[11px]">
            {activePhotoIdx + 1} / {photos.length} foto
          </span>
        </div>

        {photos.length > 1 && (
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
            {photos.map((p, idx) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setActivePhotoIdx(idx)}
                className={`w-16 h-16 shrink-0 rounded-[12px] overflow-hidden border-[2px] ${
                  idx === activePhotoIdx
                    ? "border-ink-black shadow-ink-sm"
                    : "border-ink-hairline opacity-70"
                }`}
              >
                <img
                  src={p.url}
                  alt={p.caption || "Foto"}
                  className={`w-full h-full object-cover ${bwMode ? "photo-comic-bw" : ""}`}
                />
              </button>
            ))}
          </div>
        )}

        {/* Title & Metadata */}
        <div className="space-y-1">
          <h1 className="font-display font-bold text-[26px] lg:text-[32px] leading-tight">
            {record.title}
          </h1>
          <div className="flex items-center gap-2 flex-wrap text-xs font-body font-bold text-ink-soft">
            <StarRating value={record.rating} size="sm" />
            <span>· {record.category}</span>
            <span>· {formattedDate}</span>
            {record.payload.pricePerPortion && (
              <span>· {record.payload.pricePerPortion}</span>
            )}
          </div>
          {!isOwner && author && (
            <Link
              href={`/social/${author.username}`}
              className="inline-flex items-center gap-2 pt-1.5 text-xs font-body font-extrabold text-ink-black hover:underline"
            >
              <img
                src={author.avatarUrl || "/logo.svg"}
                alt={author.displayName}
                className="w-6 h-6 rounded-full border-[1.4px] border-ink-black object-cover bg-paper-canvas"
              />
              <span>Oleh {author.displayName} (@{author.username})</span>
            </Link>
          )}
        </div>

        {/* Menu Receipt Card */}
        {record.payload.menuItems && record.payload.menuItems.length > 0 && (
          <section className="rounded-[20px] bg-paper-white border-[1.8px] border-ink-black shadow-ink-md p-5 space-y-2.5">
            <div className="flex items-center justify-between border-b-[1.5px] border-dashed border-ink-black pb-2">
              <h2 className="font-display font-semibold text-sm tracking-wide">
                STRUK MENU DIPESAN
              </h2>
              <span className="font-body font-extrabold text-[10px] text-ink-muted">
                {record.payload.menuItems.length} item
              </span>
            </div>
            <ul className="divide-y divide-dashed divide-ink-black/25">
              {record.payload.menuItems.map((m) => (
                <li
                  key={m.id}
                  className="flex items-center justify-between gap-3 py-2 font-body text-sm"
                >
                  <span className="font-bold text-ink-black">{m.name}</span>
                  <span className="font-extrabold text-ink-black shrink-0 rounded-full bg-paper-canvas border-[1.3px] border-ink-black px-2.5 py-0.5 text-xs">
                    {m.price || "—"}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Speech Bubble Tasting Note */}
        <section className="rounded-[20px] bg-paper-white border-[1.8px] border-ink-black shadow-ink-md p-5 space-y-1.5">
          <div className="font-body font-extrabold text-[10px] tracking-wider text-ink-muted">
            CATATAN RASA:
          </div>
          <p className="font-doodle font-bold text-[20px] leading-snug text-ink-black">
            “{record.payload.note}”
          </p>
        </section>

        {/* RPG Stat Breakdown Bars */}
        <section className="rounded-[20px] bg-paper-white border-[1.8px] border-ink-black shadow-ink-md p-5 space-y-3.5">
          <h2 className="font-display font-semibold text-sm tracking-wide">
            STATISTIK ULASAN
          </h2>
          {[
            ["Rasa Menu", record.payload.stats.taste],
            ["Suasana Tempat", record.payload.stats.ambience],
            ["Harga / Porsi", record.payload.stats.value],
          ].map(([label, val]) => (
            <div key={String(label)} className="space-y-1">
              <div className="flex items-center justify-between text-xs font-body">
                <span className="font-bold">{label}</span>
                <span className="font-extrabold">{Number(val).toFixed(1)} / 5.0</span>
              </div>
              <div className="w-full h-3 rounded-full bg-paper-canvas border-[1.4px] border-ink-black p-[2px]">
                <div
                  className="h-full rounded-full bg-ink-black"
                  style={{ width: `${Math.min(100, (Number(val) / 5) * 100)}%` }}
                />
              </div>
            </div>
          ))}
        </section>

        {/* Location Card */}
        <section className="rounded-[20px] bg-paper-white border-[1.8px] border-ink-black shadow-ink-md p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 font-display font-semibold text-sm">
              <MapPin className="w-4 h-4" />
              <span>{record.payload.address || record.payload.area}</span>
            </div>
          </div>
          <MiniPinMap
            latitude={record.latitude}
            longitude={record.longitude}
            heightClass="h-44"
          />
          <Link
            href="/map"
            className="block w-full text-center rounded-full bg-doodle-yellow border-[1.8px] border-ink-black shadow-ink-sm py-3 font-display font-semibold text-sm hover:translate-y-[-1px] transition-transform"
          >
            Lihat Lokasi di Peta Album →
          </Link>
        </section>
      </div>

      <BeRealShareModal
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        record={record}
        username={author?.username ? author.username.toUpperCase() : username}
      />
    </AppShell>
  );
}
