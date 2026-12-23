"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { X, Download, Share2, Check } from "lucide-react";
import type { JournalRecord } from "@/lib/types";

interface BeRealShareModalProps {
  open: boolean;
  onClose: () => void;
  record: JournalRecord;
  username?: string;
}

const CANVAS_W = 1080;
const CANVAS_H = 1920;

function latLngToTileXY(lat: number, lng: number, zoom: number) {
  const n = Math.pow(2, zoom);
  const x = ((lng + 180) / 360) * n;
  const latRad = (lat * Math.PI) / 180;
  const y =
    ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n;
  return { x, y };
}

function loadImage(src: string, crossOrigin = false): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    if (crossOrigin) img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  filter?: string
) {
  const imgRatio = img.width / img.height;
  const boxRatio = w / h;
  let sx = 0;
  let sy = 0;
  let sw = img.width;
  let sh = img.height;

  if (imgRatio > boxRatio) {
    sw = img.height * boxRatio;
    sx = (img.width - sw) / 2;
  } else {
    sh = img.width / boxRatio;
    sy = (img.height - sh) / 2;
  }

  ctx.save();
  if (filter) ctx.filter = filter;
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
  ctx.restore();
}

function drawFallbackComicMap(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  areaLabel: string
) {
  ctx.fillStyle = "#F5F4EF";
  ctx.fillRect(0, 0, w, h);

  // Dashed sketchbook grid
  ctx.strokeStyle = "#DEDAD0";
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 12]);
  for (let gx = 80; gx < w; gx += 120) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, h);
    ctx.stroke();
  }
  for (let gy = 80; gy < h; gy += 120) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(w, gy);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // Park block
  ctx.fillStyle = "#E8E5DC";
  ctx.strokeStyle = "#111111";
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, w * 0.1, h * 0.18, w * 0.28, h * 0.18, 28);
  ctx.fill();
  ctx.stroke();

  drawRoundedRect(ctx, w * 0.62, h * 0.56, w * 0.28, h * 0.2, 32);
  ctx.fill();
  ctx.stroke();

  // Main roads
  const drawRoad = (x1: number, y1: number, x2: number, y2: number, rw: number) => {
    ctx.strokeStyle = "#FFFFFF";
    ctx.lineWidth = rw;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    ctx.strokeStyle = "#111111";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  };

  drawRoad(w * 0.44, 0, w * 0.54, h, 38);
  drawRoad(0, h * 0.42, w, h * 0.34, 30);
  drawRoad(0, h * 0.72, w, h * 0.68, 24);

  if (areaLabel) {
    ctx.fillStyle = "#8E8C84";
    ctx.font = "800 28px Nunito, system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(areaLabel.toUpperCase(), w / 2, h * 0.64);
  }
}

async function buildMapCanvas(
  lat: number,
  lng: number,
  w: number,
  h: number,
  areaLabel: string
): Promise<HTMLCanvasElement> {
  const mapCanvas = document.createElement("canvas");
  mapCanvas.width = w;
  mapCanvas.height = h;
  const mctx = mapCanvas.getContext("2d");
  if (!mctx) return mapCanvas;

  const zoom = 15;
  const tileSize = 256;
  const centerTile = latLngToTileXY(lat, lng, zoom);
  const centerPxX = centerTile.x * tileSize;
  const centerPxY = centerTile.y * tileSize;

  const leftPx = centerPxX - w / 2;
  const topPx = centerPxY - h / 2;

  const startTX = Math.floor(leftPx / tileSize);
  const endTX = Math.floor((leftPx + w) / tileSize);
  const startTY = Math.floor(topPx / tileSize);
  const endTY = Math.floor((topPx + h) / tileSize);

  const tiles: { tx: number; ty: number; dx: number; dy: number }[] = [];
  for (let tx = startTX; tx <= endTX; tx++) {
    for (let ty = startTY; ty <= endTY; ty++) {
      tiles.push({
        tx,
        ty,
        dx: tx * tileSize - leftPx,
        dy: ty * tileSize - topPx,
      });
    }
  }

  // Cap tile requests so rendering stays super fast
  const loaded = await Promise.all(
    tiles.slice(0, 24).map(async (t) => {
      const url = `https://tile.openstreetmap.org/${zoom}/${t.tx}/${t.ty}.png`;
      const img = await loadImage(url, true);
      return { ...t, img };
    })
  );

  const anyLoaded = loaded.some((t) => t.img !== null);

  if (anyLoaded) {
    mctx.fillStyle = "#F5F4EF";
    mctx.fillRect(0, 0, w, h);
    mctx.save();
    mctx.filter = "grayscale(100%) contrast(0.96) brightness(1.06) sepia(0.06)";
    for (const t of loaded) {
      if (t.img) {
        mctx.drawImage(t.img, t.dx, t.dy, tileSize, tileSize);
      }
    }
    mctx.restore();
  } else {
    drawFallbackComicMap(mctx, w, h, areaLabel);
  }

  // Draw comic MAM pin centered on the location
  const cx = w / 2;
  const cy = h / 2;
  const scale = w < 500 ? 0.68 : 1;

  // Pin shadow
  mctx.fillStyle = "rgba(17,17,17,0.22)";
  mctx.beginPath();
  mctx.ellipse(cx, cy + 28 * scale, 22 * scale, 9 * scale, 0, 0, Math.PI * 2);
  mctx.fill();

  // Outer yellow circle
  mctx.fillStyle = "#FFF08A";
  mctx.strokeStyle = "#111111";
  mctx.lineWidth = 7 * scale;
  mctx.beginPath();
  mctx.arc(cx, cy, 34 * scale, 0, Math.PI * 2);
  mctx.fill();
  mctx.stroke();

  // Inner black dot
  mctx.fillStyle = "#111111";
  mctx.beginPath();
  mctx.arc(cx, cy, 12 * scale, 0, Math.PI * 2);
  mctx.fill();

  return mapCanvas;
}

export function BeRealShareModal({
  open,
  onClose,
  record,
  username = "PENJELAJAHMIE",
}: BeRealShareModalProps) {
  const [swapped, setSwapped] = useState(false); // false = food main + map PiP; true = map main + food PiP
  const [bwMode, setBwMode] = useState(false); // toggle B&W / Asli
  const [exporting, setExporting] = useState(false);
  const [feedback, setFeedback] = useState("");
  const previewMapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setFeedback("");
  }, [open]);

  const coverUrl = record.payload.photos?.[0]?.url || "/logo.svg";

  const formattedDate = new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(record.createdAt));

  const generateShareBlob = useCallback(async (): Promise<Blob | null> => {
    const canvas = document.createElement("canvas");
    canvas.width = CANVAS_W;
    canvas.height = CANVAS_H;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    // 1. Comic White Paper Background
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // Subtle paper top border frame
    const padX = 56;
    const padTop = 76;
    const mediaW = CANVAS_W - padX * 2;
    const mediaH = 1380;
    const mediaR = 48;

    // Load food photo & logo
    const [foodImg, logoImg] = await Promise.all([
      loadImage(coverUrl, coverUrl.startsWith("http")),
      loadImage("/logo.svg", false),
    ]);

    const mainMapCanvas = await buildMapCanvas(
      record.latitude,
      record.longitude,
      swapped ? mediaW : 290,
      swapped ? mediaH : 370,
      record.payload.area
    );

    const photoFilter = bwMode ? "grayscale(100%) contrast(1.08)" : undefined;

    // 2. Main Media Box with comic hard offset shadow
    ctx.fillStyle = "#111111";
    drawRoundedRect(ctx, padX + 12, padTop + 12, mediaW, mediaH, mediaR);
    ctx.fill();

    ctx.save();
    drawRoundedRect(ctx, padX, padTop, mediaW, mediaH, mediaR);
    ctx.clip();

    if (!swapped) {
      if (foodImg) {
        drawCoverImage(ctx, foodImg, padX, padTop, mediaW, mediaH, photoFilter);
      } else {
        ctx.fillStyle = "#F4F2EC";
        ctx.fillRect(padX, padTop, mediaW, mediaH);
      }
    } else {
      ctx.drawImage(mainMapCanvas, padX, padTop, mediaW, mediaH);
    }

    // Subtle bottom gradient inside media for watermark legibility
    const grad = ctx.createLinearGradient(0, padTop + mediaH - 190, 0, padTop + mediaH);
    grad.addColorStop(0, "rgba(17,17,17,0)");
    grad.addColorStop(1, "rgba(17,17,17,0.48)");
    ctx.fillStyle = grad;
    ctx.fillRect(padX, padTop + mediaH - 190, mediaW, 190);

    // MAM! Watermark centered near bottom of media (like BeReal.!)
    ctx.textAlign = "center";
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "700 46px Fredoka, system-ui, sans-serif";
    ctx.fillText("MAM!", CANVAS_W / 2, padTop + mediaH - 46);

    ctx.restore();

    // Main media crisp comic border
    ctx.strokeStyle = "#111111";
    ctx.lineWidth = 8;
    drawRoundedRect(ctx, padX, padTop, mediaW, mediaH, mediaR);
    ctx.stroke();

    // 3. Top-Left PiP Frame (290×370)
    const pipX = padX + 34;
    const pipY = padTop + 34;
    const pipW = 286;
    const pipH = 368;
    const pipR = 32;

    // PiP hard offset shadow
    ctx.fillStyle = "#111111";
    drawRoundedRect(ctx, pipX + 8, pipY + 8, pipW, pipH, pipR);
    ctx.fill();

    ctx.save();
    drawRoundedRect(ctx, pipX, pipY, pipW, pipH, pipR);
    ctx.clip();

    if (!swapped) {
      ctx.drawImage(mainMapCanvas, pipX, pipY, pipW, pipH);
    } else if (foodImg) {
      drawCoverImage(ctx, foodImg, pipX, pipY, pipW, pipH, photoFilter);
    } else {
      ctx.fillStyle = "#F4F2EC";
      ctx.fillRect(pipX, pipY, pipW, pipH);
    }

    ctx.restore();

    ctx.strokeStyle = "#111111";
    ctx.lineWidth = 7;
    drawRoundedRect(ctx, pipX, pipY, pipW, pipH, pipR);
    ctx.stroke();

    // 4. Footer Section (clean comic divider + rating + date·place + username)
    const footerTop = padTop + mediaH + 54;

    // Tiny dashed divider line matching sketch feel
    ctx.strokeStyle = "#111111";
    ctx.lineWidth = 4;
    ctx.setLineDash([12, 10]);
    ctx.beginPath();
    ctx.moveTo(padX, footerTop);
    ctx.lineTo(CANVAS_W - padX, footerTop);
    ctx.stroke();
    ctx.setLineDash([]);

    // Rating Pill
    const ratingText = `★ ${record.rating.toFixed(1)}  ·  ${record.category}`;
    ctx.font = "800 30px Nunito, system-ui, sans-serif";
    const pillW = Math.min(mediaW, ctx.measureText(ratingText).width + 64);
    const pillX = (CANVAS_W - pillW) / 2;
    const pillY = footerTop + 44;

    ctx.fillStyle = "#FFF08A";
    ctx.strokeStyle = "#111111";
    ctx.lineWidth = 5;
    drawRoundedRect(ctx, pillX, pillY, pillW, 64, 32);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#111111";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(ratingText, CANVAS_W / 2, pillY + 33);

    // Date · Place line (exact sketch match!)
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = "#4A4A46";
    ctx.font = "700 34px Nunito, system-ui, sans-serif";
    const metaLine = `${formattedDate} · ${record.title}`;
    const trimmedMeta = metaLine.length > 38 ? `${metaLine.slice(0, 36)}…` : metaLine;
    ctx.fillText(trimmedMeta, CANVAS_W / 2, pillY + 126);

    // Bold Username + Mini Logo lockup (like AISEYH in BeReal!)
    const nameY = pillY + 236;
    ctx.fillStyle = "#111111";
    ctx.font = "700 72px Fredoka, system-ui, sans-serif";
    const displayUser = username.toUpperCase();
    ctx.fillText(displayUser, CANVAS_W / 2 + (logoImg ? 40 : 0), nameY);

    if (logoImg) {
      const textW = ctx.measureText(displayUser).width;
      const logoSize = 68;
      const lx = CANVAS_W / 2 + 40 - textW / 2 - logoSize - 18;
      ctx.drawImage(logoImg, lx, nameY - 56, logoSize, logoSize);
    }

    return new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
  }, [bwMode, coverUrl, formattedDate, record, swapped, username]);

  async function handleDownload() {
    setExporting(true);
    setFeedback("");
    try {
      const blob = await generateShareBlob();
      if (!blob) {
        setFeedback("Gagal membuat gambar.");
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `mam-share-${record.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.png`;
      a.click();
      URL.revokeObjectURL(url);
      setFeedback("Gambar 9:16 berhasil diunduh! Siap posting ke IG/TikTok/X.");
    } finally {
      setExporting(false);
    }
  }

  async function handleNativeShare() {
    setExporting(true);
    setFeedback("");
    try {
      const blob = await generateShareBlob();
      if (!blob) {
        setFeedback("Gagal membuat gambar.");
        return;
      }
      const file = new File([blob], "mam-food-diary.png", { type: "image/png" });
      const shareText = `${record.title} (★ ${record.rating.toFixed(1)}) — "${record.payload.note}" #MAMFoodDiary`;

      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: `MAM! — ${record.title}`,
          text: shareText,
          files: [file],
        });
        setFeedback("Berhasil dibagikan!");
      } else {
        // Fallback: download PNG + copy caption
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `mam-share-${record.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.png`;
        a.click();
        URL.revokeObjectURL(url);
        try {
          await navigator.clipboard.writeText(shareText);
        } catch {
          // ignore clipboard permission error
        }
        setFeedback("PNG diunduh & caption disalin! Tinggal upload ke sosmed.");
      }
    } catch {
      // User cancelled share sheet
    } finally {
      setExporting(false);
    }
  }

  if (!open) return null;

  // OSM tile URL for instant live preview inside the modal (no extra Leaflet overhead)
  const previewZoom = 14;
  const pt = latLngToTileXY(record.latitude, record.longitude, previewZoom);
  const tileX = Math.floor(pt.x);
  const tileY = Math.floor(pt.y);
  const previewMapSrc = `https://tile.openstreetmap.org/${previewZoom}/${tileX}/${tileY}.png`;

  return (
    <div className="fixed inset-0 z-[1500] bg-ink-black/65 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-[380px] rounded-[28px] bg-paper-canvas border-[2px] border-ink-black shadow-ink-lg p-4 space-y-3.5 my-auto">
        {/* Modal Header */}
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display font-bold text-lg leading-tight">
              Share Kartu MAM!
            </h2>
            <p className="font-body font-bold text-[10px] text-ink-soft">
              Klik frame kecil di pojok untuk tukar posisi foto &amp; peta
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="w-9 h-9 rounded-full bg-paper-white border-[1.6px] border-ink-black shadow-ink-sm flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Toggle Control: B&W / Asli */}
        <div className="flex items-center justify-center">
          <button
            type="button"
            onClick={() => setBwMode((v) => !v)}
            className="rounded-full bg-paper-white border-[1.5px] border-ink-black shadow-ink-sm px-3.5 py-1 font-body font-extrabold text-[11px]"
          >
            Filter: {bwMode ? "B&W Comic" : "Warna Asli"}
          </button>
        </div>

        {/* Live 9:16 Comic White BeReal-style Card Preview */}
        <div className="mx-auto w-[270px] aspect-[9/16] rounded-[22px] bg-paper-white border-[2px] border-ink-black shadow-ink-md p-3 flex flex-col justify-between">
          {/* Media Area: both layers stay mounted so swapping is 0ms instant with zero flicker */}
          <div className="relative flex-1 min-h-0 rounded-[16px] border-[2px] border-ink-black shadow-ink-sm overflow-hidden bg-paper-canvas">
            {/* Food Layer */}
            <div
              role={swapped ? "button" : undefined}
              tabIndex={swapped ? 0 : undefined}
              onClick={swapped ? () => setSwapped(false) : undefined}
              onKeyDown={
                swapped
                  ? (e) => {
                      if (e.key === "Enter" || e.key === " ") setSwapped(false);
                    }
                  : undefined
              }
              title={swapped ? "Klik untuk jadikan foto utama" : undefined}
              className={
                swapped
                  ? "absolute top-2.5 left-2.5 z-20 w-[74px] h-[94px] rounded-[12px] overflow-hidden border-[2px] border-ink-black shadow-ink-sm bg-paper-white cursor-pointer active:scale-95"
                  : "absolute inset-0 z-10 overflow-hidden"
              }
            >
              <img
                src={coverUrl}
                alt={record.title}
                decoding="async"
                className={`w-full h-full object-cover ${bwMode ? "photo-comic-bw" : ""}`}
              />
            </div>

            {/* Map Layer */}
            <div
              ref={previewMapRef}
              role={!swapped ? "button" : undefined}
              tabIndex={!swapped ? 0 : undefined}
              onClick={!swapped ? () => setSwapped(true) : undefined}
              onKeyDown={
                !swapped
                  ? (e) => {
                      if (e.key === "Enter" || e.key === " ") setSwapped(true);
                    }
                  : undefined
              }
              title={!swapped ? "Klik untuk jadikan peta utama" : undefined}
              className={
                !swapped
                  ? "absolute top-2.5 left-2.5 z-20 w-[74px] h-[94px] rounded-[12px] overflow-hidden border-[2px] border-ink-black shadow-ink-sm bg-[#F5F4EF] cursor-pointer active:scale-95"
                  : "absolute inset-0 z-10 bg-[#F5F4EF] overflow-hidden"
              }
            >
              <img
                src={previewMapSrc}
                alt={`Peta ${record.payload.area}`}
                decoding="async"
                className="w-full h-full object-cover"
                style={{
                  filter: "grayscale(100%) contrast(0.95) brightness(1.06) sepia(0.06)",
                }}
              />
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div
                  className={`rounded-full bg-doodle-yellow border-ink-black flex items-center justify-center shadow-ink-sm ${
                    !swapped ? "w-5 h-5 border-2" : "w-9 h-9 border-[3px]"
                  }`}
                >
                  <div
                    className={`rounded-full bg-ink-black ${
                      !swapped ? "w-1.5 h-1.5" : "w-3 h-3"
                    }`}
                  />
                </div>
              </div>
            </div>

            {/* Bottom Gradient + MAM! Watermark */}
            <div className="absolute inset-x-0 bottom-0 z-[15] h-14 bg-gradient-to-t from-ink-black/55 to-transparent flex items-end justify-center pb-2 pointer-events-none">
              <span className="font-display font-bold text-paper-white text-sm tracking-wide">
                MAM!
              </span>
            </div>
          </div>

          {/* Card Footer (Exact sketch + rating + logo!) */}
          <div className="pt-2.5 mt-2.5 border-t-[1.5px] border-dashed border-ink-black flex flex-col items-center text-center gap-1">
            <span className="inline-flex items-center rounded-full bg-doodle-yellow border-[1.3px] border-ink-black px-2 py-0.5 font-body font-extrabold text-[9px]">
              ★ {record.rating.toFixed(1)} · {record.category}
            </span>
            <p className="font-body font-bold text-[10px] text-ink-soft truncate max-w-full">
              {formattedDate} · {record.title}
            </p>
            <div className="inline-flex items-center gap-1.5">
              <img
                src="/logo.svg"
                alt="MAM!"
                className="w-5 h-5 rounded-full border border-ink-black"
              />
              <span className="font-display font-bold text-[18px] leading-none tracking-wide uppercase">
                {username}
              </span>
            </div>
          </div>
        </div>

        {feedback && (
          <div className="flex items-center justify-center gap-1.5 rounded-xl bg-doodle-yellow border-[1.4px] border-ink-black px-3 py-1.5 font-body font-bold text-[11px] text-center">
            <Check className="w-3.5 h-3.5 shrink-0" />
            <span>{feedback}</span>
          </div>
        )}

        {/* Action Buttons */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleDownload}
            disabled={exporting}
            className="inline-flex items-center justify-center gap-1.5 rounded-full bg-paper-white border-[1.8px] border-ink-black shadow-ink-sm py-2.5 font-display font-semibold text-xs active:translate-y-[1px] disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            {exporting ? "Membuat..." : "Simpan PNG"}
          </button>
          <button
            type="button"
            onClick={handleNativeShare}
            disabled={exporting}
            className="inline-flex items-center justify-center gap-1.5 rounded-full bg-ink-black text-paper-white border-[1.8px] border-ink-black shadow-ink-sm py-2.5 font-display font-semibold text-xs active:translate-y-[1px] disabled:opacity-50"
          >
            <Share2 className="w-3.5 h-3.5" />
            {exporting ? "Membuat..." : "Share Sosmed"}
          </button>
        </div>
      </div>
    </div>
  );
}
