"use client";

import React, { useEffect, useRef } from "react";
import L from "leaflet";

interface MiniPinMapProps {
  latitude: number;
  longitude: number;
  onChange?: (lat: number, lng: number) => void;
  heightClass?: string;
}

export default function MiniPinMap({
  latitude,
  longitude,
  onChange,
  heightClass = "h-48",
}: MiniPinMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [latitude, longitude],
      zoom: 14,
      zoomControl: false,
    });

    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap",
      maxZoom: 19,
    }).addTo(map);

    const pinIcon = L.divIcon({
      className: "mam-pin-icon",
      html: `<div style="width:28px;height:28px;border-radius:999px;background:#FFF08A;border:2.5px solid #111111;box-shadow:2px 2px 0 #111111;display:flex;align-items:center;justify-content:center;"><div style="width:8px;height:8px;border-radius:999px;background:#111111;"></div></div>`,
      iconSize: [28, 28],
      iconAnchor: [14, 14],
    });

    const marker = L.marker([latitude, longitude], {
      icon: pinIcon,
      draggable: Boolean(onChange),
    }).addTo(map);

    if (onChange) {
      marker.on("dragend", () => {
        const p = marker.getLatLng();
        onChange(Number(p.lat.toFixed(5)), Number(p.lng.toFixed(5)));
      });
      map.on("click", (ev: L.LeafletMouseEvent) => {
        marker.setLatLng(ev.latlng);
        onChange(Number(ev.latlng.lat.toFixed(5)), Number(ev.latlng.lng.toFixed(5)));
      });
    }

    mapRef.current = map;
    markerRef.current = marker;

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (mapRef.current && markerRef.current) {
      markerRef.current.setLatLng([latitude, longitude]);
      mapRef.current.setView([latitude, longitude], mapRef.current.getZoom());
    }
  }, [latitude, longitude]);

  return (
    <div
      className={`mam-comic-map w-full ${heightClass} rounded-[14px] overflow-hidden border-[1.6px] border-ink-black`}
    >
      <div ref={containerRef} className="w-full h-full" />
    </div>
  );
}
