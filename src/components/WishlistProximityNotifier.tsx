"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bell, X, ArrowRight } from "lucide-react";
import { haversineMeters, formatDistance } from "@/lib/geo";
import type { WishlistItem } from "@/lib/types";

interface NearbyAlert {
  item: WishlistItem;
  distanceMeters: number;
}

const NOTIFIED_KEY = "mam_wishlist_notified_ids_v1";

export function WishlistProximityNotifier() {
  const [alert, setAlert] = useState<NearbyAlert | null>(null);
  const itemsRef = useRef<WishlistItem[]>([]);

  useEffect(() => {
    if (typeof window === "undefined" || !("geolocation" in navigator)) return;

    let active = true;
    const notified = new Set<string>();
    try {
      const raw = sessionStorage.getItem(NOTIFIED_KEY);
      if (raw) {
        for (const id of JSON.parse(raw) as string[]) notified.add(id);
      }
    } catch {
      // noop
    }

    const markNotified = (id: string) => {
      notified.add(id);
      try {
        sessionStorage.setItem(NOTIFIED_KEY, JSON.stringify([...notified]));
      } catch {
        // noop
      }
    };

    const checkPosition = (lat: number, lng: number) => {
      const unvisited = itemsRef.current.filter((w) => !w.visited);
      let closest: NearbyAlert | null = null;

      for (const item of unvisited) {
        const dist = haversineMeters(lat, lng, item.latitude, item.longitude);
        if (dist <= item.radiusMeters && !notified.has(item.id)) {
          if (!closest || dist < closest.distanceMeters) {
            closest = { item, distanceMeters: dist };
          }
        }
      }

      if (closest && active) {
        markNotified(closest.item.id);
        setAlert(closest);

        // Fire native browser notification if user granted permission
        if (typeof Notification !== "undefined" && Notification.permission === "granted") {
          try {
            new Notification(`Dekat Wishlist: ${closest.item.title}!`, {
              body: `Jaraknya cuma ${formatDistance(closest.distanceMeters)} dari posisimu (${closest.item.area}).`,
              icon: "/logo.svg",
            });
          } catch {
            // ignore notification errors on unsupported mobile browsers
          }
        }
      }
    };

    let watchId: number | null = null;

    fetch("/api/wishlist", { cache: "no-store" })
      .then(async (r) => {
        if (!r.ok) return null;
        return r.json();
      })
      .then((d) => {
        if (!active || !d) return;
        itemsRef.current = d.wishlist || [];
        watchId = navigator.geolocation.watchPosition(
          (pos) => checkPosition(pos.coords.latitude, pos.coords.longitude),
          () => {
            // Ignore silent permission denial
          },
          { enableHighAccuracy: false, maximumAge: 60_000, timeout: 15_000 }
        );
      })
      .catch(() => {});

    return () => {
      active = false;
      if (watchId !== null) navigator.geolocation.clearWatch(watchId);
    };
  }, []);

  if (!alert) return null;

  return (
    <div
      role="status"
      className="fixed top-4 left-4 right-4 lg:left-auto lg:right-6 lg:w-[360px] z-[1600] rounded-[20px] bg-doodle-yellow border-[2px] border-ink-black shadow-ink-md p-3.5 flex items-start gap-3 animate-in fade-in slide-in-from-top-2"
    >
      <div className="w-10 h-10 shrink-0 rounded-full bg-paper-white border-[1.6px] border-ink-black flex items-center justify-center">
        <Bell className="w-5 h-5 stroke-[2.2]" />
      </div>
      <div className="min-w-0 flex-1 space-y-0.5">
        <div className="font-body font-extrabold text-[10px] tracking-wide uppercase">
          Kamu dekat tempat wishlist! ({formatDistance(alert.distanceMeters)})
        </div>
        <div className="font-display font-bold text-[15px] leading-snug truncate">
          {alert.item.title}
        </div>
        <p className="font-doodle font-bold text-[14px] leading-tight text-ink-soft truncate">
          “{alert.item.note || `Ada di sekitar ${alert.item.area}`}”
        </p>
        <Link
          href="/wishlist"
          onClick={() => setAlert(null)}
          className="inline-flex items-center gap-1 pt-1 font-body font-extrabold text-[11px] underline underline-offset-2"
        >
          Lihat Wishlist <ArrowRight className="w-3 h-3" />
        </Link>
      </div>
      <button
        type="button"
        onClick={() => setAlert(null)}
        aria-label="Tutup notifikasi"
        className="w-7 h-7 shrink-0 rounded-full bg-paper-white border-[1.4px] border-ink-black flex items-center justify-center"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
