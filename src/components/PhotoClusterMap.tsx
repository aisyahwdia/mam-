"use client";

import React, { useEffect, useRef } from "react";
import L from "leaflet";
import { getFoodArtDataUrl } from "@/lib/food-art";
import { isSafeImageUrl } from "@/lib/validation";
import type { MapClusterFeature } from "@/lib/types";

interface PhotoClusterMapProps {
  features: MapClusterFeature[];
  selectedId: string | null;
  onSelect: (feature: MapClusterFeature) => void;
  onViewportChange: (bbox: string, zoom: number) => void;
  userLocation?: { lat: number; lng: number } | null;
  onUserLocationUpdate?: (loc: { lat: number; lng: number }) => void;
  initialCenter?: [number, number];
  initialZoom?: number;
  zoomControlRef?: React.MutableRefObject<{
    zoomIn: () => void;
    zoomOut: () => void;
    locate: () => void;
  } | null>;
}

export default function PhotoClusterMap({
  features,
  selectedId,
  onSelect,
  onViewportChange,
  userLocation = null,
  onUserLocationUpdate,
  initialCenter = [-6.252, 106.807],
  initialZoom = 13,
  zoomControlRef,
}: PhotoClusterMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const userLayerRef = useRef<L.LayerGroup | null>(null);
  const hasAutoCenteredRef = useRef(false);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: initialCenter,
      zoom: initialZoom,
      zoomControl: false,
      minZoom: 4,
      maxZoom: 18,
    });

    // Free OpenStreetMap tiles (no API key required) styled monochrome via CSS
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 19,
    }).addTo(map);

    const layer = L.layerGroup().addTo(map);
    const userLayer = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerRef.current = layer;
    userLayerRef.current = userLayer;

    let disposed = false;

    const emitBounds = () => {
      if (disposed || mapRef.current !== map) return;
      try {
        const b = map.getBounds();
        const bbox = `${b.getWest()},${b.getSouth()},${b.getEast()},${b.getNorth()}`;
        onViewportChange(bbox, map.getZoom());
      } catch {
        // Map already torn down during route navigation or StrictMode remount
      }
    };

    map.on("moveend", emitBounds);
    map.on("zoomend", emitBounds);

    if (zoomControlRef) {
      zoomControlRef.current = {
        zoomIn: () => map.zoomIn(),
        zoomOut: () => map.zoomOut(),
        locate: () => {
          if (navigator.geolocation) {
            navigator.geolocation.getCurrentPosition(
              (pos) => {
                const loc = { lat: pos.coords.latitude, lng: pos.coords.longitude };
                onUserLocationUpdate?.(loc);
                map.flyTo([loc.lat, loc.lng], 15, { duration: 0.5 });
              },
              () => map.flyTo(initialCenter, 13)
            );
          } else {
            map.flyTo(initialCenter, 13);
          }
        },
      };
    }

    // Initial load trigger
    const timer = window.setTimeout(emitBounds, 60);

    return () => {
      disposed = true;
      window.clearTimeout(timer);
      map.off("moveend", emitBounds);
      map.off("zoomend", emitBounds);
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
      userLayerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();

    for (const feat of features) {
      const isSelected = feat.id === selectedId;
      const showStack = feat.count > 1;
      const rawSrc = feat.previewPhoto || "";
      const safeSrc = isSafeImageUrl(rawSrc)
        ? rawSrc
        : feat.previewArtKey
        ? getFoodArtDataUrl(feat.previewArtKey)
        : "/logo.svg";

      const wrap = document.createElement("div");
      wrap.className = "mam-pin-wrap";
      wrap.setAttribute("aria-label", feat.title);

      if (showStack) {
        const back = document.createElement("div");
        back.className = "mam-pin-back";
        wrap.appendChild(back);
      }

      const card = document.createElement("div");
      card.className = `mam-pin-card${isSelected ? " is-selected" : ""}`;
      const img = document.createElement("img");
      img.setAttribute("src", safeSrc);
      img.setAttribute("alt", feat.title);
      card.appendChild(img);
      wrap.appendChild(card);

      if (showStack) {
        const badge = document.createElement("div");
        badge.className = `mam-pin-badge${isSelected ? " is-selected" : ""}`;
        badge.textContent = String(feat.count);
        wrap.appendChild(badge);
      }

      const dot = document.createElement("div");
      dot.className = `mam-pin-dot${isSelected ? " is-selected" : ""}`;
      wrap.appendChild(dot);

      const icon = L.divIcon({
        html: wrap,
        className: "mam-pin-icon",
        iconSize: [78, 82],
        iconAnchor: [39, 78],
      });

      const marker = L.marker([feat.latitude, feat.longitude], { icon });
      marker.on("click", () => {
        if (feat.isCluster && feat.expansionZoom && map.getZoom() < feat.expansionZoom) {
          onSelect(feat);
          map.flyTo([feat.latitude, feat.longitude], Math.min(feat.expansionZoom, 17), {
            duration: 0.45,
          });
        } else {
          onSelect(feat);
        }
      });

      marker.addTo(layer);
    }
  }, [features, selectedId, onSelect]);

  // Render live user location dot + dashed line to selected place
  useEffect(() => {
    const map = mapRef.current;
    const userLayer = userLayerRef.current;
    if (!map || !userLayer) return;

    userLayer.clearLayers();
    if (!userLocation) return;

    if (!hasAutoCenteredRef.current) {
      hasAutoCenteredRef.current = true;
      map.setView([userLocation.lat, userLocation.lng], map.getZoom());
    }

    const selectedFeat = features.find((f) => f.id === selectedId);
    if (selectedFeat) {
      L.polyline(
        [
          [userLocation.lat, userLocation.lng],
          [selectedFeat.latitude, selectedFeat.longitude],
        ],
        {
          color: "#111111",
          weight: 2,
          dashArray: "6 6",
          opacity: 0.65,
        }
      ).addTo(userLayer);
    }

    const userIcon = L.divIcon({
      className: "mam-pin-icon",
      html: `<div class="mam-user-dot-wrap" aria-label="Lokasimu saat ini"><div class="mam-user-dot-pulse"></div><div class="mam-user-dot-core"></div></div>`,
      iconSize: [44, 44],
      iconAnchor: [22, 22],
    });

    L.marker([userLocation.lat, userLocation.lng], {
      icon: userIcon,
      zIndexOffset: 500,
    })
      .bindTooltip("Lokasimu saat ini", {
        direction: "top",
        offset: [0, -14],
        opacity: 0.95,
      })
      .addTo(userLayer);
  }, [userLocation, features, selectedId]);

  return (
    <div className="mam-comic-map w-full h-full">
      <div ref={containerRef} className="w-full h-full" />
    </div>
  );
}
