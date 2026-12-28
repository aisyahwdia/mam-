"use client";

import React from "react";
import { Star } from "lucide-react";

interface StarRatingProps {
  value: number;
  onChange?: (val: number) => void;
  size?: "sm" | "md";
  showNumber?: boolean;
  allowDecimal?: boolean;
}

function clampRating(val: number): number {
  if (!Number.isFinite(val)) return 1;
  return Number(Math.max(1, Math.min(5, val)).toFixed(1));
}

export function StarRating({
  value,
  onChange,
  size = "sm",
  showNumber = true,
  allowDecimal = true,
}: StarRatingProps) {
  const iconClass = size === "md" ? "w-5 h-5" : "w-3.5 h-3.5";
  const safeVal = Number.isFinite(value) ? Math.max(0, Math.min(5, value)) : 0;

  const starsRow = (
    <div className="inline-flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((star) => {
        const fillPct = Math.max(0, Math.min(100, (safeVal - (star - 1)) * 100));
        const starNode = (
          <span className={`relative inline-block ${iconClass}`}>
            <Star
              className={`${iconClass} stroke-[2] stroke-ink-black fill-paper-white`}
            />
            {fillPct > 0 && (
              <span
                className="absolute inset-0 overflow-hidden"
                style={{ width: `${fillPct}%` }}
              >
                <Star
                  className={`${iconClass} stroke-[2] stroke-ink-black fill-ink-black`}
                />
              </span>
            )}
          </span>
        );

        if (onChange) {
          return (
            <button
              key={star}
              type="button"
              onClick={() => {
                if (allowDecimal && Math.abs(safeVal - star) < 0.05 && star > 1) {
                  onChange(Number((star - 0.5).toFixed(1)));
                } else {
                  onChange(star);
                }
              }}
              className="p-0.5 transition-transform hover:scale-110"
              aria-label={`Beri rating ${star} bintang`}
            >
              {starNode}
            </button>
          );
        }

        return <span key={star}>{starNode}</span>;
      })}
    </div>
  );

  if (!onChange) {
    return (
      <div className="inline-flex items-center gap-1">
        {starsRow}
        {showNumber && (
          <span
            className={`font-body font-extrabold text-ink-black ml-1 ${
              size === "md" ? "text-sm" : "text-[11px]"
            }`}
          >
            {safeVal.toFixed(1)}
          </span>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col sm:flex-row sm:items-center gap-2">
      <div className="inline-flex items-center gap-1.5">
        {starsRow}
        {showNumber && (
          <input
            type="number"
            min={1}
            max={5}
            step={0.1}
            value={safeVal}
            onChange={(e) => {
              const raw = parseFloat(e.target.value);
              if (Number.isFinite(raw)) {
                onChange(clampRating(raw));
              }
            }}
            aria-label="Nilai rating desimal"
            className="w-14 rounded-lg bg-paper-white border-[1.4px] border-ink-black px-1.5 py-0.5 text-center font-body font-extrabold text-xs text-ink-black focus:outline-none focus:bg-doodle-yellow"
          />
        )}
      </div>
      {allowDecimal && (
        <input
          type="range"
          min={1}
          max={5}
          step={0.1}
          value={safeVal}
          onChange={(e) => onChange(clampRating(parseFloat(e.target.value)))}
          aria-label="Geser rating desimal"
          className="w-full sm:w-28 accent-ink-black cursor-pointer"
        />
      )}
    </div>
  );
}
