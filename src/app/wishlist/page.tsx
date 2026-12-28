"use client";

import React, { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  Bookmark,
  Bell,
  BellRing,
  Check,
  LocateFixed,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { SparkleButton } from "@/components/SparkleButton";
import { formatDistance, haversineMeters } from "@/lib/geo";
import { getClientCache, setClientCache } from "@/lib/client-cache";
import { FOOD_CATEGORIES, type FoodCategory, type WishlistItem } from "@/lib/types";

const MiniPinMap = dynamic(() => import("@/components/MiniPinMap"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-44 rounded-[14px] bg-paper-chip border-[1.6px] border-ink-black flex items-center justify-center font-doodle font-bold">
      memuat peta...
    </div>
  ),
});

export default function WishlistPage() {
  const [items, setItems] = useState<WishlistItem[]>(
    () => getClientCache<WishlistItem[]>("wishlist") ?? []
  );
  const [loading, setLoading] = useState(
    () => getClientCache<WishlistItem[]>("wishlist") === null
  );
  const [showForm, setShowForm] = useState(false);
  const [notifPerm, setNotifPerm] = useState<string>("default");
  const [userPos, setUserPos] = useState<{ lat: number; lng: number } | null>(null);
  const [statusMsg, setStatusMsg] = useState("");
  const [testAlert, setTestAlert] = useState<{ item: WishlistItem; dist: number } | null>(null);

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<FoodCategory>("Makanan");
  const [area, setArea] = useState("");
  const [note, setNote] = useState("");
  const [radiusMeters, setRadiusMeters] = useState(500);
  const [latitude, setLatitude] = useState(-6.2615);
  const [longitude, setLongitude] = useState(106.8131);
  const [saving, setSaving] = useState(false);

  async function loadWishlist() {
    if (getClientCache<WishlistItem[]>("wishlist") === null) setLoading(true);
    try {
      const res = await fetch("/api/wishlist", { cache: "no-store" });
      if (res.status === 401) {
        setItems([]);
        setClientCache("wishlist", []);
        return;
      }
      if (!res.ok) return;
      const data = await res.json();
      const list = data.wishlist || [];
      setItems(list);
      setClientCache("wishlist", list);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadWishlist();
    if (typeof Notification !== "undefined") {
      setNotifPerm(Notification.permission);
    }
    if (typeof navigator !== "undefined" && "geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setUserPos({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        },
        () => {}
      );
    }
  }, []);

  async function handleEnableNotification() {
    if (typeof Notification === "undefined") {
      setStatusMsg("Browser ini tidak mendukung notifikasi sistem — banner dalam aplikasi tetap aktif!");
      return;
    }
    const perm = await Notification.requestPermission();
    setNotifPerm(perm);
    if (perm === "granted") {
      setStatusMsg("Notifikasi sekitar aktif! Kamu akan diingatkan saat dekat tempat wishlist.");
      if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            setUserPos({ lat: pos.coords.latitude, lng: pos.coords.longitude });
            checkNearbyNow(pos.coords.latitude, pos.coords.longitude, items);
          },
          () => {}
        );
      }
    } else {
      setStatusMsg("Izin notifikasi ditolak. Tenang, banner pengingat tetap muncul saat aplikasi dibuka.");
    }
  }

  function checkNearbyNow(lat: number, lng: number, list: WishlistItem[]) {
    const unvisited = list.filter((w) => !w.visited);
    let closest: { item: WishlistItem; dist: number } | null = null;
    for (const item of unvisited) {
      const dist = haversineMeters(lat, lng, item.latitude, item.longitude);
      if (dist <= item.radiusMeters && (!closest || dist < closest.dist)) {
        closest = { item, dist };
      }
    }
    if (closest) {
      setTestAlert(closest);
      if (typeof Notification !== "undefined" && Notification.permission === "granted") {
        try {
          new Notification(`Dekat Wishlist: ${closest.item.title}!`, {
            body: `Jaraknya cuma ${formatDistance(closest.dist)} dari kamu.`,
            icon: "/logo.svg",
          });
        } catch {
          // noop
        }
      }
    } else {
      setStatusMsg("Belum ada tempat wishlist dalam radius posisimu saat ini.");
    }
  }

  function handleUseMyGps() {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(5));
        const lng = Number(pos.coords.longitude.toFixed(5));
        setLatitude(lat);
        setLongitude(lng);
        setUserPos({ lat, lng });
      },
      () => setStatusMsg("Izin lokasi ditolak. Klik langsung di peta untuk taruh pin.")
    );
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (title.trim().length < 2) {
      setStatusMsg("Nama tempat minimal 2 karakter.");
      return;
    }
    setSaving(true);
    setStatusMsg("");
    try {
      const res = await fetch("/api/wishlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          category,
          area: area.trim(),
          note: note.trim(),
          latitude,
          longitude,
          radiusMeters,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg(data.error || "Gagal menambah wishlist.");
        return;
      }
      setItems((prev) => [data.item, ...prev]);
      setTitle("");
      setNote("");
      setShowForm(false);
      setStatusMsg(`"${data.item.title}" ditambahkan ke wishlist!`);
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleVisited(item: WishlistItem) {
    const nextVisited = !item.visited;
    // Optimistic instant update
    setItems((prev) =>
      prev
        .map((w) => (w.id === item.id ? { ...w, visited: nextVisited } : w))
        .sort((a, b) => Number(a.visited) - Number(b.visited))
    );
    try {
      const res = await fetch(`/api/wishlist/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ visited: nextVisited }),
      });
      if (!res.ok) throw new Error("failed");
    } catch {
      // Rollback on failure
      setItems((prev) =>
        prev
          .map((w) => (w.id === item.id ? { ...w, visited: item.visited } : w))
          .sort((a, b) => Number(a.visited) - Number(b.visited))
      );
      setStatusMsg("Gagal memperbarui status wishlist.");
    }
  }

  async function handleDelete(item: WishlistItem) {
    const prevSnapshot = items;
    // Optimistic instant removal
    setItems((prev) => prev.filter((w) => w.id !== item.id));
    try {
      const res = await fetch(`/api/wishlist/${item.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("failed");
    } catch {
      setItems(prevSnapshot);
      setStatusMsg("Gagal menghapus wishlist.");
    }
  }

  const unvisitedCount = items.filter((i) => !i.visited).length;

  return (
    <AppShell>
      <div className="max-w-[960px] mx-auto px-5 lg:px-9 pt-5 lg:pt-8 space-y-5">
        {/* Header */}
        <header className="flex items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-2">
              <Bookmark className="w-6 h-6 stroke-[2.2]" />
              <h1 className="font-display font-bold text-2xl lg:text-[28px]">
                Wishlist Makan
              </h1>
            </div>
            <p className="font-body font-bold text-xs lg:text-[13px] text-ink-soft">
              {unvisitedCount} tempat belum dikunjungi · notifikasi otomatis saat di sekitar
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-full bg-ink-black text-paper-white border-[1.8px] border-ink-black shadow-ink-sm px-4 py-2 font-display font-semibold text-xs lg:text-sm shrink-0"
          >
            {showForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            <span>{showForm ? "Tutup" : "Tambah"}</span>
          </button>
        </header>

        {/* Proximity Notification Control Card */}
        <section className="rounded-[20px] bg-doodle-yellow border-[1.8px] border-ink-black shadow-ink-sm p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 shrink-0 rounded-full bg-paper-white border-[1.6px] border-ink-black flex items-center justify-center">
              {notifPerm === "granted" ? (
                <BellRing className="w-5 h-5" />
              ) : (
                <Bell className="w-5 h-5" />
              )}
            </div>
            <div>
              <h2 className="font-display font-semibold text-[15px]">
                Notifikasi Radar Wishlist
              </h2>
              <p className="font-body font-bold text-[11px]">
                {statusMsg ||
                  (notifPerm === "granted"
                    ? "Aktif! Aplikasi akan mengingatkan saat kamu berada di dalam radius wishlist."
                    : "Aktifkan notifikasi agar kamu diingatkan saat lewat dekat tempat wishlist.")}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleEnableNotification}
              className="rounded-full bg-paper-white border-[1.6px] border-ink-black shadow-ink-sm px-3.5 py-1.5 font-display font-semibold text-xs"
            >
              {notifPerm === "granted" ? "Cek Sekitar" : "Aktifkan Notif"}
            </button>
          </div>
        </section>

        {/* Live Nearby Alert Preview */}
        {testAlert && (
          <div className="rounded-[18px] bg-paper-white border-[2px] border-ink-black shadow-ink-md p-4 flex items-center justify-between gap-3">
            <div>
              <div className="font-body font-extrabold text-[10px] text-ink-soft uppercase">
                Terdeteksi dekat kamu ({formatDistance(testAlert.dist)})
              </div>
              <div className="font-display font-bold text-base">
                {testAlert.item.title}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setTestAlert(null)}
              className="w-8 h-8 rounded-full bg-paper-canvas border-[1.4px] border-ink-black flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Add Wishlist Form */}
        {showForm && (
          <form
            onSubmit={handleAdd}
            className="rounded-[24px] bg-paper-white border-[2px] border-ink-black shadow-ink-md p-5 lg:p-6 space-y-4"
          >
            <h3 className="font-display font-bold text-lg">Tambah Tempat ke Wishlist</h3>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="space-y-3">
                <div className="space-y-1">
                  <label className="block font-body font-extrabold text-[11px]">
                    NAMA TEMPAT
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Mis. Gultik Blok M Plaza"
                    required
                    className="w-full rounded-[14px] bg-paper-canvas border-[1.6px] border-ink-black px-3.5 py-2 font-body font-bold text-sm focus:outline-none focus:bg-paper-white"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block font-body font-extrabold text-[11px]">
                    KATEGORI
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {FOOD_CATEGORIES.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setCategory(cat)}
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
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label className="block font-body font-extrabold text-[11px]">
                      AREA
                    </label>
                    <input
                      type="text"
                      value={area}
                      onChange={(e) => setArea(e.target.value)}
                      placeholder="Contoh: Blok M / Pondok"
                      className="w-full rounded-[14px] bg-paper-canvas border-[1.6px] border-ink-black px-3 py-2 font-body font-bold text-sm focus:outline-none focus:bg-paper-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block font-body font-extrabold text-[11px]">
                      RADIUS NOTIF
                    </label>
                    <select
                      value={radiusMeters}
                      onChange={(e) => setRadiusMeters(Number(e.target.value))}
                      className="w-full rounded-[14px] bg-paper-canvas border-[1.6px] border-ink-black px-3 py-2 font-body font-bold text-sm focus:outline-none"
                    >
                      <option value={250}>250 m</option>
                      <option value={500}>500 m</option>
                      <option value={1000}>1 km</option>
                      <option value={2000}>2 km</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="block font-body font-extrabold text-[11px]">
                    CATATAN (OPSIONAL)
                  </label>
                  <textarea
                    rows={2}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="“pengen cobain menu andalannya!”"
                    className="w-full rounded-[14px] bg-paper-canvas border-[1.6px] border-ink-black px-3.5 py-2 font-doodle font-bold text-base focus:outline-none focus:bg-paper-white resize-none"
                  />
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-body font-extrabold text-[11px]">
                    PIN LOKASI WISHLIST
                  </span>
                  <button
                    type="button"
                    onClick={handleUseMyGps}
                    className="inline-flex items-center gap-1 rounded-full bg-paper-chip border-[1.3px] border-ink-black px-2.5 py-1 font-body font-extrabold text-[10px]"
                  >
                    <LocateFixed className="w-3 h-3" />
                    GPS Saat Ini
                  </button>
                </div>
                <MiniPinMap
                  latitude={latitude}
                  longitude={longitude}
                  onChange={(lat, lng) => {
                    setLatitude(lat);
                    setLongitude(lng);
                  }}
                  heightClass="h-52"
                />
                <p className="font-body font-bold text-[10px] text-ink-muted">
                  {latitude.toFixed(4)}, {longitude.toFixed(4)} · notif aktif dalam radius {formatDistance(radiusMeters)}
                </p>
              </div>
            </div>

            <SparkleButton type="submit" disabled={saving} className="w-full">
              {saving ? "MENYIMPAN..." : "SIMPAN KE WISHLIST"}
            </SparkleButton>
          </form>
        )}

        {/* Wishlist Cards */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[1, 2].map((i) => (
              <div
                key={i}
                className="h-32 rounded-[20px] bg-paper-white border-[1.8px] border-ink-black animate-pulse"
              />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-[24px] bg-paper-white border-[1.8px] border-ink-black shadow-ink-md p-10 text-center space-y-2">
            <img src="/logo.svg" alt="MAM!" className="w-16 h-16 mx-auto" />
            <p className="font-display font-semibold text-lg">Wishlist masih kosong</p>
            <p className="font-doodle font-bold text-base text-ink-soft">
              “simpan tempat makan impianmu biar nggak lupa mampir!”
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {items.map((item) => {
              const dist = userPos
                ? haversineMeters(userPos.lat, userPos.lng, item.latitude, item.longitude)
                : null;
              const isNear = dist !== null && dist <= item.radiusMeters && !item.visited;

              return (
                <article
                  key={item.id}
                  className={`rounded-[20px] border-[1.8px] border-ink-black shadow-ink-md p-4 space-y-2.5 transition-all ${
                    item.visited
                      ? "bg-paper-chip/70 opacity-75"
                      : isNear
                      ? "bg-doodle-yellow"
                      : "bg-paper-white"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3
                          className={`font-display font-bold text-[17px] leading-snug ${
                            item.visited ? "line-through" : ""
                          }`}
                        >
                          {item.title}
                        </h3>
                        {isNear && (
                          <span className="rounded-full bg-ink-black text-paper-white px-2 py-0.5 font-body font-bold text-[9px]">
                            DEKAT!
                          </span>
                        )}
                      </div>
                      <div className="font-body font-bold text-[11px] text-ink-soft">
                        {[
                          item.category,
                          item.area,
                          `radius ${formatDistance(item.radiusMeters)}`,
                          dist !== null ? `${formatDistance(dist)} dari kamu` : "",
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDelete(item)}
                      aria-label="Hapus wishlist"
                      className="w-8 h-8 shrink-0 rounded-full bg-paper-white border-[1.4px] border-ink-black flex items-center justify-center"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {item.note && (
                    <p className="font-doodle font-bold text-base text-ink-black leading-tight">
                      “{item.note}”
                    </p>
                  )}

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => handleToggleVisited(item)}
                      className={`inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-ink-black px-3 py-1 font-body font-extrabold text-[11px] ${
                        item.visited
                          ? "bg-paper-white text-ink-black"
                          : "bg-ink-black text-paper-white"
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                      {item.visited ? "Sudah Dikunjungi" : "Tandai Sudah Mampir"}
                    </button>
                    {!item.visited && (
                      <Link
                        href="/new"
                        className="rounded-full bg-paper-white border-[1.5px] border-ink-black px-3 py-1 font-body font-extrabold text-[11px]"
                      >
                        Catat Ulasan →
                      </Link>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}
