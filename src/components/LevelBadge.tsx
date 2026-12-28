"use client";

import type { LevelBadgeIcon } from "@/lib/levels";

export function LevelBadgeEmblem({
  icon,
  size = 18,
  className = "",
}: {
  icon: LevelBadgeIcon;
  size?: number;
  className?: string;
}) {
  switch (icon) {
    case "spoon":
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          <path d="M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z" />
          <path d="M12 11v10" />
          <path d="M9.5 21h5" />
        </svg>
      );
    case "compass":
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="9" />
          <polygon points="15.5 8.5 13.5 13.5 8.5 15.5 10.5 10.5 15.5 8.5" />
        </svg>
      );
    case "star-plate":
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="9" />
          <path d="m12 7 1.4 2.9 3.1.4-2.2 2.2.5 3.1L12 14.1l-2.8 1.5.5-3.1-2.2-2.2 3.1-.4L12 7Z" />
        </svg>
      );
    case "trophy":
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
          <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
          <path d="M4 22h16" />
          <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
          <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
          <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
        </svg>
      );
    case "crown":
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          <path d="M2 18h20v2H2z" />
          <path d="m3 15 2-9 5 4 2-6 2 6 5-4 2 9H3z" />
        </svg>
      );
  }
}

export function LevelBadge({
  level,
  badgeName,
  icon,
  compact = false,
  locked = false,
  targetLabel,
}: {
  level: number;
  badgeName: string;
  icon: LevelBadgeIcon;
  compact?: boolean;
  locked?: boolean;
  targetLabel?: string;
}) {
  if (compact) {
    return (
      <span
        className={`inline-flex items-center gap-1 rounded-full border-[1.4px] border-ink-black px-2 py-0.5 font-display text-[11px] font-bold leading-none ${
          locked ? "bg-paper-chip text-ink-muted opacity-70" : "bg-doodle-yellow text-ink-black"
        }`}
      >
        <LevelBadgeEmblem icon={icon} size={12} />
        <span>Lv. {level}</span>
        <span className="hidden sm:inline">· {badgeName}</span>
      </span>
    );
  }

  return (
    <div
      className={`flex items-center gap-2.5 rounded-[16px] border-[1.6px] border-ink-black px-3 py-2.5 transition-all ${
        locked
          ? "bg-paper-chip text-ink-muted opacity-65"
          : "bg-doodle-yellow text-ink-black shadow-ink-sm"
      }`}
    >
      <div
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-[1.5px] border-ink-black bg-paper-white ${
          locked ? "text-ink-muted" : "text-ink-black"
        }`}
      >
        <LevelBadgeEmblem icon={icon} size={18} />
      </div>
      <div className="min-w-0 flex-1">
        <p className="font-display text-xs font-bold leading-tight text-ink-black">
          Lv. {level} · {badgeName}
        </p>
        {targetLabel && (
          <p className="truncate font-body text-[10px] font-bold text-ink-soft">{targetLabel}</p>
        )}
      </div>
    </div>
  );
}
