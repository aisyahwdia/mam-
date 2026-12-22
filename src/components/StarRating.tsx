"use client";

import React from "react";
import { Star } from "lucide-react";

interface StarRatingProps {
  value: number;
  onChange?: (val: number) => void;
  size?: "sm" | "md";
  showNumber?: boolean;
}

export function StarRating({
  value,
  onChange,
  size = "sm",
  showNumber = true,
}: StarRatingProps) {
  const iconClass = size === "md" ? "w-5 h-5" : "w-3.5 h-3.5";

  return (
    <div className="inline-flex items-center gap-1">
      <div className="inline-flex items-center gap-0.5">
        {[1, 2, 3, 4, 5].map((star) => {
          const filled = value >= star - 0.35;
          if (onChange) {
            return (
              <button
                key={star}
                type="button"
                onClick={() => onChange(star)}
                className="p-0.5 transition-transform hover:scale-110"
                aria-label={`Beri rating ${star} bintang`}
              >
                <Star
                  className={`${iconClass} stroke-[2] stroke-ink-black ${
                    filled ? "fill-ink-black" : "fill-paper-white"
                  }`}
                />
              </button>
            );
          }
          return (
            <Star
              key={star}
              className={`${iconClass} stroke-[2] stroke-ink-black ${
                filled ? "fill-ink-black" : "fill-paper-white"
              }`}
            />
          );
        })}
      </div>
      {showNumber && (
        <span
          className={`font-body font-extrabold text-ink-black ml-1 ${
            size === "md" ? "text-sm" : "text-[11px]"
          }`}
        >
          {value.toFixed(1)}
        </span>
      )}
    </div>
  );
}
