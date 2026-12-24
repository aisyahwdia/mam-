"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { Search, Plus, Minus, Crosshair, SlidersHorizontal, ArrowRight, X } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { StarRating } from "@/components/StarRating";
import { formatDistance, haversineMeters } from "@/lib/geo";
import { FOOD_CATEGORIES, type JournalRecord, type MapClusterFeature } from "@/lib/types";

const PhotoClusterMap = dynamic(() => import("@/components/PhotoClusterMap"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full bg-paper-canvas flex items-center justify-center font-doodle font-bold text-xl text-ink-soft">
      “membuka peta album...”
    </div>
  ),
});

export default function MapAlbumPage() {
  const [features, setFeatures] = useState<MapClusterFeature[]>([]);
  const [allJournals, setAllJournals] = useState<JournalRecord[]>([]);
  const [totalPhotos, setTotalPhotos] = useState(0);
  const [selected, setSelected] = useState<MapClusterFeature | null>(null);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("Semua");
  const [showFilters, setShowFilters] = useState(false);
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);

  const bboxRef = useRef<string>("-180,-85,180,85");
  const zoomRef = useRef<number>(13);
  const controlsRef = useRef<{
    zoomIn: () => void;
    zoomOut: () => void;
    locate: () => void;
  } | null>(null);

  useEffect(() => {
    fetch("/api/journals")
      .then((r) => r.json())
      .then((d) => setAllJournals(d.journals || []))
      .catch(() => {});

    if (typeof navigator !== "undefined" && "geolocation" in navigator) {
      const watchId = navigator.geolocation.watchPosition(
        (pos) => {
          setUserLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        },
        () => {},
        { enableHighAccuracy: false, maximumAge: 30_000, timeout: 15_000 }
      );
      return () => navigator.geolocation.clearWatch(watchId);
    }
  }, []);

  const fetchClusters = useCallback(
    async (bbox: string, zoom: number, q: string, cat: string) => {
      try {
        const params = new URLSearchParams({
          bbox,
          zoom: String(zoom),
        });
        if (q.trim()) params.set("search", q.trim());
        if (cat !== "Semua") params.set("category", cat);
        const res = await fetch(`/api/map/clusters?${params.toString()}`);
        if (!res.ok) return;
        const data = await res.json();
        setFeatures(data.features || []);
        setTotalPhotos(data.totalPhotos || 0);
        setSelected((prev) => {
          if (prev && data.features?.some((f: MapClusterFeature) => f.id === prev.id)) {
            return prev;
          }
          return data.features?.[0] || null;
        });
      } catch {
        // Ignore offline transient error
      }
    },
    []
  );

  const handleViewportChange = useCallback(
    (bbox: string, zoom: number) => {
      bboxRef.current = bbox;
      zoomRef.current = zoom;
      fetchClusters(bbox, zoom, search, category);
    },
    [fetchClusters, search, category]
  );

  useEffect(() => {
    fetchClusters(bboxRef.current, zoomRef.current, search, category);
  }, [search, category, fetchClusters]);

  const selectedRecords = selected
    ? allJournals.filter((j) => selected.recordIds.includes(j.id))
    : [];
  const primaryRecord = selectedRecords[0] || null;
  const selectedDistance =
    userLocation && selected
      ? formatDistance(
          haversineMeters(
            userLocation.lat,
            userLocation.lng,
            selected.latitude,
            selected.longitude
          )
        )
      : null;

  return (
    <AppShell fullBleed>
      <div className="w-full h-full flex flex-col lg:flex-row">
        {/* Map Canvas */}
        <div className="relative flex-1 h-full min-h-[500px]">
          <PhotoClusterMap
            features={features}
            selectedId={selected?.id || null}
            onSelect={(f) => setSelected(f)}
            onViewportChange={handleViewportChange}
            userLocation={userLocation}
            onUserLocationUpdate={setUserLocation}
            zoomControlRef={controlsRef}
          />

          {/* Floating Search & Filter Bar */}
          <div className="absolute top-4 left-4 right-4 lg:right-auto z-[1000] flex flex-col gap-2 max-w-[460px]">
            <div className="flex items-center gap-2">
              <div className="flex-1 flex items-center gap-2 rounded-full bg-paper-white border-[1.8px] border-ink-black shadow-ink-sm px-4 py-2">
                <Search className="w-4 h-4 shrink-0" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari area, jalan, atau makanan..."
                  className="w-full bg-transparent text-[13px] font-body font-bold placeholder:text-ink-muted focus:outline-none"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    aria-label="Hapus pencarian"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => setShowFilters((v) => !v)}
                aria-label="Filter kategori"
                className={`w-10 h-10 shrink-0 rounded-full border-[1.8px] border-ink-black shadow-ink-sm flex items-center justify-center ${
                  showFilters || category !== "Semua" ? "bg-doodle-yellow" : "bg-paper-white"
                }`}
              >
                <SlidersHorizontal className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center rounded-full bg-doodle-yellow border-[1.5px] border-ink-black shadow-ink-sm px-3 py-1 font-body font-extrabold text-[11px]">
                Album View · {totalPhotos} foto
              </span>
              {category !== "Semua" && (
                <button
                  type="button"
                  onClick={() => setCategory("Semua")}
                  className="inline-flex items-center gap-1 rounded-full bg-ink-black text-paper-white px-2.5 py-1 font-body font-bold text-[10px]"
                >
                  {category} <X className="w-3 h-3" />
                </button>
              )}
            </div>

            {showFilters && (
              <div className="flex items-center gap-1.5 flex-wrap rounded-2xl bg-paper-white border-[1.6px] border-ink-black shadow-ink-sm p-2.5">
                {["Semua", ...FOOD_CATEGORIES].map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setCategory(cat);
                      setShowFilters(false);
                    }}
                    className={`rounded-full px-3 py-1 border-[1.4px] border-ink-black font-body font-bold text-[11px] ${
                      category === cat
                        ? "bg-ink-black text-paper-white"
                        : "bg-paper-white text-ink-black"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right Zoom & GPS Circular Controls */}
          <div className="absolute right-4 top-1/2 -translate-y-1/2 z-[1000] flex flex-col gap-2">
            <button
              type="button"
              onClick={() => controlsRef.current?.zoomIn()}
              aria-label="Zoom in"
              className="w-10 h-10 rounded-full bg-paper-white border-[1.6px] border-ink-black shadow-ink-sm flex items-center justify-center active:translate-y-[1px]"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
            </button>
            <button
              type="button"
              onClick={() => controlsRef.current?.zoomOut()}
              aria-label="Zoom out"
              className="w-10 h-10 rounded-full bg-paper-white border-[1.6px] border-ink-black shadow-ink-sm flex items-center justify-center active:translate-y-[1px]"
            >
              <Minus className="w-4 h-4 stroke-[2.5]" />
            </button>
            <button
              type="button"
              onClick={() => controlsRef.current?.locate()}
              aria-label="Lokasi saat ini"
              className="w-10 h-10 rounded-full bg-doodle-yellow border-[1.6px] border-ink-black shadow-ink-sm flex items-center justify-center active:translate-y-[1px]"
            >
              <Crosshair className="w-4 h-4 stroke-[2.2]" />
            </button>
          </div>

          {/* Mobile Selected Preview Card (matches Figma 03!) */}
          {selected && (
            <div className="lg:hidden absolute left-4 right-4 bottom-24 z-[1000] rounded-[22px] bg-paper-white border-[2px] border-ink-black shadow-ink-md p-3 flex items-center gap-3">
              <div className="w-[74px] h-[74px] shrink-0 rounded-[14px] overflow-hidden border-[1.5px] border-ink-black bg-paper-canvas">
                <img
                  src={selected.previewPhoto || "/logo.svg"}
                  alt={selected.title}
                  className="w-full h-full object-cover photo-comic-bw"
                />
              </div>
              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display font-semibold text-[15px] truncate">
                    {selected.title}
                  </h3>
                  <span className="shrink-0 rounded-full bg-doodle-yellow border-[1.2px] border-ink-black px-2 py-0.5 font-body font-extrabold text-[10px]">
                    {selected.count} foto
                  </span>
                </div>
                {selected.rating && (
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <StarRating value={selected.rating} size="sm" />
                    <span className="font-body font-bold text-[10px] text-ink-soft">
                      · {selected.category}
                      {selectedDistance ? ` · ${selectedDistance} dari kamu` : ""}
                    </span>
                  </div>
                )}
                {selected.note && (
                  <p className="font-doodle font-bold text-[15px] text-ink-black truncate">
                    “{selected.note}”
                  </p>
                )}
                {primaryRecord && (
                  <Link
                    href={`/journals/${primaryRecord.id}`}
                    className="inline-flex items-center gap-1 font-body font-extrabold text-[11px] text-ink-black underline underline-offset-2"
                  >
                    Buka Ulasan Lengkap <ArrowRight className="w-3 h-3" />
                  </Link>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Desktop Right Split Detail Drawer (matches Figma 09!) */}
        <aside className="hidden lg:flex w-[360px] shrink-0 flex-col bg-paper-white border-l-2 border-ink-black p-6 overflow-y-auto gap-4">
          {selected ? (
            <>
              <div className="flex items-center justify-between">
                <h2 className="font-display font-bold text-lg truncate">
                  {selected.isCluster
                    ? `Klaster ${selected.area || "Area"}`
                    : selected.area || "Lokasi Terpilih"}
                </h2>
                <span className="rounded-full bg-doodle-yellow border-[1.4px] border-ink-black px-2.5 py-0.5 font-body font-extrabold text-[11px]">
                  {selected.recordIds.length} tempat
                </span>
              </div>

              <div className="w-full h-[180px] rounded-[18px] overflow-hidden border-[1.8px] border-ink-black shadow-ink-sm bg-paper-canvas">
                <img
                  src={selected.previewPhoto || "/logo.svg"}
                  alt={selected.title}
                  className="w-full h-full object-cover photo-comic-bw"
                />
              </div>

              {primaryRecord && (
                <>
                  <div>
                    <h3 className="font-display font-bold text-[22px] leading-tight">
                      {primaryRecord.title}
                    </h3>
                    <div className="flex items-center gap-2 mt-1 flex-wrap">
                      <StarRating value={primaryRecord.rating} size="sm" />
                      <span className="font-body font-bold text-xs text-ink-soft">
                        · {primaryRecord.category} · {primaryRecord.payload.pricePerPortion}
                      </span>
                    </div>
                    {selectedDistance && (
                      <div className="mt-2 inline-flex items-center rounded-full bg-paper-chip border-[1.4px] border-ink-black px-2.5 py-0.5 font-body font-extrabold text-[11px]">
                        Jarak dari posisimu: {selectedDistance}
                      </div>
                    )}
                  </div>

                  <div className="rounded-2xl bg-paper-canvas border-[1.6px] border-ink-black p-3.5">
                    <p className="font-doodle font-bold text-[17px] leading-snug">
                      “{primaryRecord.payload.note}”
                    </p>
                  </div>

                  <div className="space-y-2.5">
                    {[
                      ["Rasa Kuah & Menu", primaryRecord.payload.stats.taste],
                      ["Suasana Tempat", primaryRecord.payload.stats.ambience],
                      ["Harga / Porsi", primaryRecord.payload.stats.value],
                    ].map(([label, score]) => (
                      <div key={String(label)} className="space-y-1">
                        <div className="flex justify-between font-body text-xs">
                          <span className="font-bold">{label}</span>
                          <span className="font-extrabold">{Number(score).toFixed(1)}</span>
                        </div>
                        <div className="w-full h-2.5 rounded-full bg-paper-canvas border-[1.3px] border-ink-black p-[1.5px]">
                          <div
                            className="h-full rounded-full bg-ink-black"
                            style={{ width: `${Math.min(100, (Number(score) / 5) * 100)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  <Link
                    href={`/journals/${primaryRecord.id}`}
                    className="w-full text-center rounded-full bg-doodle-yellow border-[1.8px] border-ink-black shadow-ink-sm py-2.5 font-display font-semibold text-sm hover:translate-y-[-1px] transition-transform"
                  >
                    Buka Detail Ulasan →
                  </Link>
                </>
              )}

              {selectedRecords.length > 1 && (
                <div className="space-y-2 pt-2 border-t border-ink-hairline">
                  <div className="font-body font-extrabold text-[10px] tracking-wider text-ink-muted">
                    TEMPAT LAIN DI KLASTER INI
                  </div>
                  {selectedRecords.slice(1).map((rec) => (
                    <Link
                      key={rec.id}
                      href={`/journals/${rec.id}`}
                      className="flex items-center justify-between rounded-[14px] bg-paper-canvas border-[1.5px] border-ink-black px-3.5 py-2.5 hover:bg-doodle-yellow transition-colors"
                    >
                      <span className="font-display font-semibold text-sm truncate">
                        {rec.title}
                      </span>
                      <span className="font-body font-extrabold text-xs shrink-0 ml-2">
                        {rec.rating.toFixed(1)} ★
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center gap-3">
              <img src="/logo.svg" alt="MAM!" className="w-16 h-16" />
              <p className="font-doodle font-bold text-lg text-ink-soft">
                “klik salah satu pin foto di peta untuk melihat ulasannya!”
              </p>
            </div>
          )}
        </aside>
      </div>
    </AppShell>
  );
}
