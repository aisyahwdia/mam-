"use client";

import React, { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, Camera, X, LocateFixed, Plus, Trash2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { SparkleButton } from "@/components/SparkleButton";
import { StarRating } from "@/components/StarRating";
import { useOfflineStatus } from "@/components/OfflineProvider";
import {
  clearFormDraft,
  enqueueOfflineJournal,
  loadFormDraft,
  saveFormDraft,
} from "@/lib/offline-db";
import { FOOD_CATEGORIES, type FoodCategory, type MenuItem } from "@/lib/types";

const MiniPinMap = dynamic(() => import("@/components/MiniPinMap"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-44 rounded-[14px] bg-paper-chip border-[1.6px] border-ink-black flex items-center justify-center font-doodle font-bold">
      memuat peta...
    </div>
  ),
});

interface FormState {
  title: string;
  category: FoodCategory;
  rating: number;
  taste: number;
  ambience: number;
  value: number;
  note: string;
  area: string;
  address: string;
  city: string;
  pricePerPortion: string;
  menuItems: MenuItem[];
  latitude: number;
  longitude: number;
  photos: { id: string; url: string; caption?: string }[];
}

function createEmptyMenuRow(): MenuItem {
  return {
    id: `m-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: "",
    price: "",
  };
}

const DEFAULT_FORM: FormState = {
  title: "",
  category: "Makanan",
  rating: 4.5,
  taste: 4.5,
  ambience: 4.2,
  value: 4.4,
  note: "",
  area: "",
  address: "",
  city: "",
  pricePerPortion: "",
  menuItems: [{ id: "m-1", name: "", price: "" }],
  latitude: -6.2615,
  longitude: 106.8131,
  photos: [],
};

async function compressImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxSide = 900;
        let { width, height } = img;
        if (width > maxSide || height > maxSide) {
          const ratio = Math.min(maxSide / width, maxSide / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", 0.78));
      };
      img.onerror = reject;
      img.src = String(reader.result);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function NewJournalPage() {
  const router = useRouter();
  const { refreshPending } = useOfflineStatus();
  const [form, setForm] = useState<FormState>(DEFAULT_FORM);
  const [draftStatus, setDraftStatus] = useState("Auto-save siap");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [hydrated, setHydrated] = useState(false);

  // Restore draft from LocalStorage on mount (PRD Edge Case Recovery!)
  useEffect(() => {
    const saved = loadFormDraft<Partial<FormState>>();
    if (saved) {
      const validCategory =
        saved.category && FOOD_CATEGORIES.includes(saved.category)
          ? saved.category
          : "Makanan";
      const isStaleDemoDraft =
        !saved.title && !saved.note && saved.area === "Kemang";
      const restoredMenuItems =
        Array.isArray(saved.menuItems) && saved.menuItems.length > 0
          ? saved.menuItems
          : [{ id: "m-1", name: "", price: "" }];
      setForm((prev) => ({
        ...prev,
        ...saved,
        category: validCategory,
        area: isStaleDemoDraft ? "" : saved.area ?? "",
        address: isStaleDemoDraft ? "" : saved.address ?? "",
        city: isStaleDemoDraft ? "" : saved.city ?? "",
        pricePerPortion: isStaleDemoDraft ? "" : saved.pricePerPortion ?? "",
        menuItems: restoredMenuItems,
      }));
      setDraftStatus("Draft dipulihkan ✓");
    }
    setHydrated(true);
  }, []);

  // Auto-save draft to LocalStorage whenever form changes
  useEffect(() => {
    if (!hydrated) return;
    const timer = setTimeout(() => {
      saveFormDraft(form as unknown as Record<string, unknown>);
      setDraftStatus("Auto-saved ✓");
    }, 350);
    return () => clearTimeout(timer);
  }, [form, hydrated]);

  async function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const remainingSlots = Math.max(0, 5 - form.photos.length);
    const picked = files.slice(0, remainingSlots);

    const newPhotos: { id: string; url: string; caption?: string }[] = [];
    for (const file of picked) {
      if (!file.type.startsWith("image/")) continue;
      try {
        const compressed = await compressImage(file);
        newPhotos.push({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          url: compressed,
          caption: file.name,
        });
      } catch {
        // skip unreadable image
      }
    }

    if (newPhotos.length > 0) {
      setForm((prev) => ({ ...prev, photos: [...prev.photos, ...newPhotos] }));
    }
    e.target.value = "";
  }

  function handleLocateGps() {
    if (!navigator.geolocation) {
      setError("Browser tidak mendukung GPS.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setForm((prev) => ({
          ...prev,
          latitude: Number(pos.coords.latitude.toFixed(5)),
          longitude: Number(pos.coords.longitude.toFixed(5)),
        }));
      },
      () => setError("Izin lokasi ditolak. Kamu tetap bisa klik pin di peta!")
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (form.title.trim().length < 2) {
      setError("Nama tempat makan wajib diisi minimal 2 huruf.");
      return;
    }
    if (form.note.trim().length < 2) {
      setError("Yuk tulis sedikit catatan rasa atau suasananya!");
      return;
    }

    const cleanedMenuItems = form.menuItems
      .map((m) => ({
        id: m.id,
        name: m.name.trim(),
        price: m.price.trim(),
      }))
      .filter((m) => m.name.length > 0);

    const derivedPrice =
      form.pricePerPortion.trim() ||
      (cleanedMenuItems.length === 1
        ? cleanedMenuItems[0].price
        : cleanedMenuItems.length > 1
        ? `${cleanedMenuItems.length} menu tercatat`
        : "");

    const payload = {
      title: form.title.trim(),
      category: form.category,
      rating: form.rating,
      latitude: form.latitude,
      longitude: form.longitude,
      area: form.area.trim(),
      address: form.address.trim(),
      city: form.city.trim(),
      pricePerPortion: derivedPrice,
      note: form.note.trim(),
      stats: {
        taste: form.taste,
        ambience: form.ambience,
        value: form.value,
      },
      photos: form.photos,
      menuItems: cleanedMenuItems,
    };

    setSubmitting(true);
    try {
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        await enqueueOfflineJournal({
          tempId: `offline-${Date.now()}`,
          payload,
          createdAt: new Date().toISOString(),
        });
        await refreshPending();
        clearFormDraft();
        router.push("/");
        return;
      }

      const res = await fetch("/api/journals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal menyimpan jurnal.");
        return;
      }
      clearFormDraft();
      router.push(`/journals/${data.journal.id}?share=1`);
    } catch {
      // Save to offline IndexedDB queue seamlessly!
      await enqueueOfflineJournal({
        tempId: `offline-${Date.now()}`,
        payload,
        createdAt: new Date().toISOString(),
      });
      await refreshPending();
      clearFormDraft();
      router.push("/");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AppShell>
      <form
        onSubmit={handleSubmit}
        className="max-w-[1060px] mx-auto px-5 lg:px-10 pt-5 lg:pt-8 space-y-5 lg:space-y-6"
      >
        {/* Header */}
        <header className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              aria-label="Kembali"
              className="w-10 h-10 rounded-full bg-paper-white border-[1.6px] border-ink-black shadow-ink-sm flex items-center justify-center shrink-0"
            >
              <ChevronLeft className="w-5 h-5" />
            </Link>
            <div>
              <h1 className="font-display font-bold text-xl lg:text-[28px] leading-tight">
                Catat Makan Baru
              </h1>
              <p className="hidden lg:block font-body font-bold text-[13px] text-ink-soft">
                Entri otomatis tersimpan ke draft lokal saat mengetik
              </p>
            </div>
          </div>

          <span className="rounded-full bg-doodle-yellow border-[1.5px] border-ink-black px-3 py-1 font-body font-extrabold text-[10px] lg:text-[11px] shrink-0">
            {draftStatus}
          </span>
        </header>

        {error && (
          <div className="rounded-2xl bg-doodle-yellow border-[1.6px] border-ink-black px-4 py-2.5 font-body font-bold text-xs">
            {error}
          </div>
        )}

        {/* 2-Column Desktop / Stacked Mobile Editor (matches Figma 04 & 10!) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-7">
          {/* Left Column: Photo Upload + Map Picker */}
          <div className="lg:col-span-5 space-y-4">
            <label className="block cursor-pointer rounded-[22px] bg-paper-white border-[2px] border-dashed border-ink-black p-6 lg:p-10 text-center space-y-2 hover:bg-paper-chip/50 transition-colors">
              <input
                type="file"
                accept="image/*"
                multiple
                onChange={handlePhotoUpload}
                className="sr-only"
              />
              <Camera className="w-9 h-9 mx-auto stroke-[1.8]" />
              <div className="font-display font-semibold text-[15px]">
                Tambah Foto Makanan (B&amp;W / Asli)
              </div>
              <div className="font-body font-semibold text-[11px] text-ink-muted">
                Maks 5 foto · dikompres otomatis &amp; tersimpan saat offline
              </div>
            </label>

            {form.photos.length > 0 && (
              <div className="grid grid-cols-3 gap-2.5">
                {form.photos.map((p) => (
                  <div
                    key={p.id}
                    className="relative aspect-square rounded-[14px] overflow-hidden border-[1.5px] border-ink-black bg-paper-white"
                  >
                    <img
                      src={p.url}
                      alt={p.caption || "Preview"}
                      className="w-full h-full object-cover photo-comic-bw"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          photos: prev.photos.filter((x) => x.id !== p.id),
                        }))
                      }
                      aria-label="Hapus foto"
                      className="absolute top-1 right-1 w-6 h-6 rounded-full bg-ink-black text-paper-white flex items-center justify-center"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Mini Pin Picker Card */}
            <div className="rounded-[22px] bg-paper-white border-[1.8px] border-ink-black shadow-ink-sm p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-body font-extrabold text-[11px] tracking-wide">
                  PIN LOKASI DI PETA
                </span>
                <button
                  type="button"
                  onClick={handleLocateGps}
                  className="inline-flex items-center gap-1 rounded-full bg-paper-chip border-[1.3px] border-ink-black px-2.5 py-1 font-body font-extrabold text-[10px]"
                >
                  <LocateFixed className="w-3 h-3" />
                  GPS Saat Ini
                </button>
              </div>
              <MiniPinMap
                latitude={form.latitude}
                longitude={form.longitude}
                onChange={(lat, lng) =>
                  setForm((prev) => ({ ...prev, latitude: lat, longitude: lng }))
                }
                heightClass="h-44 lg:h-48"
              />
              <p className="font-body font-bold text-[11px] text-ink-muted">
                Klik/geser pin · {form.latitude.toFixed(4)}, {form.longitude.toFixed(4)}
              </p>
            </div>
          </div>

          {/* Right Column: Form Card */}
          <div className="lg:col-span-7 rounded-[24px] bg-paper-white border-[2px] border-ink-black shadow-ink-md p-5 lg:p-7 space-y-4">
            <div className="space-y-1.5">
              <label className="block font-body font-extrabold text-[11px] tracking-wide">
                NAMA TEMPAT MAKAN
              </label>
              <input
                type="text"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="Mis. Ramen Ya! Kemang"
                className="w-full rounded-[14px] bg-paper-canvas border-[1.6px] border-ink-black px-4 py-2.5 font-body font-bold text-sm focus:outline-none focus:bg-paper-white focus:shadow-ink-sm"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block font-body font-extrabold text-[11px] tracking-wide">
                KATEGORI MAKANAN
              </label>
              <div className="flex items-center gap-2 flex-wrap">
                {FOOD_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setForm({ ...form, category: cat })}
                    className={`rounded-full px-3.5 py-1.5 border-[1.5px] border-ink-black font-body font-bold text-xs ${
                      form.category === cat
                        ? "bg-ink-black text-paper-white"
                        : "bg-paper-white text-ink-black"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-[14px] bg-paper-canvas border-[1.6px] border-ink-black px-4 py-3 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <span className="font-body font-extrabold text-[11px] tracking-wide">
                  RATING KESELURUHAN
                </span>
                <StarRating
                  value={form.rating}
                  onChange={(val) => setForm({ ...form, rating: val, taste: val })}
                  size="md"
                  allowDecimal
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-dashed border-ink-black/25">
                {[
                  { key: "taste" as const, label: "Rasa" },
                  { key: "ambience" as const, label: "Suasana" },
                  { key: "value" as const, label: "Harga/Porsi" },
                ].map(({ key, label }) => (
                  <div key={key} className="space-y-1">
                    <div className="flex items-center justify-between text-[10px] font-body font-extrabold">
                      <span>{label}</span>
                      <span>{form[key].toFixed(1)}</span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={5}
                      step={0.1}
                      value={form[key]}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          [key]: Number(parseFloat(e.target.value).toFixed(1)),
                        })
                      }
                      className="w-full accent-ink-black cursor-pointer"
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Dynamic Menu Items & Side-by-Side Prices */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="font-body font-extrabold text-[11px] tracking-wide">
                  MENU YANG DIPESAN &amp; HARGA
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setForm((prev) => ({
                      ...prev,
                      menuItems: [...prev.menuItems, createEmptyMenuRow()],
                    }))
                  }
                  className="inline-flex items-center gap-1 rounded-full bg-doodle-yellow border-[1.4px] border-ink-black px-2.5 py-1 font-body font-extrabold text-[10px] hover:translate-y-[-1px] transition-transform"
                >
                  <Plus className="w-3 h-3" />
                  Tambah Menu
                </button>
              </div>
              <div className="space-y-2">
                {form.menuItems.map((item, idx) => (
                  <div key={item.id} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={item.name}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          menuItems: prev.menuItems.map((m) =>
                            m.id === item.id ? { ...m, name: e.target.value } : m
                          ),
                        }))
                      }
                      placeholder={`Menu ${idx + 1} (mis. Ramen Ayam)`}
                      className="min-w-0 flex-1 rounded-[12px] bg-paper-canvas border-[1.5px] border-ink-black px-3 py-2 font-body font-bold text-xs sm:text-sm focus:outline-none focus:bg-paper-white"
                    />
                    <input
                      type="text"
                      value={item.price}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          menuItems: prev.menuItems.map((m) =>
                            m.id === item.id ? { ...m, price: e.target.value } : m
                          ),
                        }))
                      }
                      placeholder="Rp 35.000"
                      className="w-28 sm:w-36 shrink-0 rounded-[12px] bg-paper-canvas border-[1.5px] border-ink-black px-3 py-2 font-body font-bold text-xs sm:text-sm focus:outline-none focus:bg-paper-white"
                    />
                    {form.menuItems.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setForm((prev) => ({
                            ...prev,
                            menuItems: prev.menuItems.filter((m) => m.id !== item.id),
                          }))
                        }
                        aria-label={`Hapus menu ${idx + 1}`}
                        className="w-9 h-9 shrink-0 rounded-full bg-paper-white border-[1.4px] border-ink-black flex items-center justify-center hover:bg-doodle-yellow"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
              <p className="font-body font-bold text-[10px] text-ink-muted">
                Catat setiap makanan/minuman beserta harganya di sebelahnya agar teman bisa tahu!
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="block font-body font-extrabold text-[11px] tracking-wide">
                CATATAN RASA &amp; SUASANA
              </label>
              <textarea
                rows={4}
                value={form.note}
                onChange={(e) => setForm({ ...form, note: e.target.value })}
                placeholder="“kuah kaldu ayamnya gurih banget, wajib tambah telur setengah matang!”"
                className="w-full rounded-[14px] bg-paper-canvas border-[1.6px] border-ink-black px-4 py-3 font-doodle font-bold text-lg leading-snug focus:outline-none focus:bg-paper-white focus:shadow-ink-sm resize-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="block font-body font-extrabold text-[11px] tracking-wide">
                  AREA / KELURAHAN
                </label>
                <input
                  type="text"
                  value={form.area}
                  onChange={(e) => setForm({ ...form, area: e.target.value })}
                  placeholder="Contoh: Blok M / Pondok"
                  className="w-full rounded-[14px] bg-paper-canvas border-[1.6px] border-ink-black px-3.5 py-2 font-body font-bold text-sm focus:outline-none focus:bg-paper-white"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block font-body font-extrabold text-[11px] tracking-wide">
                  KOTA (OPSIONAL)
                </label>
                <input
                  type="text"
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                  placeholder="Contoh: Padang / Jakarta"
                  className="w-full rounded-[14px] bg-paper-canvas border-[1.6px] border-ink-black px-3.5 py-2 font-body font-bold text-sm focus:outline-none focus:bg-paper-white"
                />
              </div>
            </div>

            <SparkleButton
              type="submit"
              size="lg"
              disabled={submitting}
              className="w-full mt-2"
            >
              {submitting ? "MENYIMPAN..." : "SIMPAN JURNAL"}
            </SparkleButton>
          </div>
        </div>
      </form>
    </AppShell>
  );
}
