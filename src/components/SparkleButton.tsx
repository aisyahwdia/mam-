import React from "react";

function SparkleIcon({ className = "w-3.5 h-3.5" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 20 20"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M10 1L12.1 7.9L19 10L12.1 12.1L10 19L7.9 12.1L1 10L7.9 7.9L10 1Z" />
    </svg>
  );
}

interface SparkleButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode;
  variant?: "black" | "yellow" | "white";
  size?: "sm" | "md" | "lg";
}

export function SparkleButton({
  children,
  variant = "black",
  size = "md",
  className = "",
  ...props
}: SparkleButtonProps) {
  const colors =
    variant === "yellow"
      ? "bg-doodle-yellow text-ink-black border-ink-black"
      : variant === "white"
      ? "bg-paper-white text-ink-black border-ink-black"
      : "bg-ink-black text-paper-white border-ink-black";

  const sizing =
    size === "sm"
      ? "px-4 py-2 text-xs gap-2"
      : size === "lg"
      ? "px-6 py-3.5 text-sm gap-3.5"
      : "px-5 py-2.5 text-sm gap-2.5";

  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center rounded-full border-[1.8px] font-display font-semibold tracking-wide shadow-ink-sm transition-transform active:translate-x-[1px] active:translate-y-[1px] active:shadow-none disabled:opacity-50 disabled:cursor-not-allowed ${colors} ${sizing} ${className}`}
    >
      <SparkleIcon className="w-3.5 h-3.5 shrink-0" />
      <span>{children}</span>
      <SparkleIcon className="w-3.5 h-3.5 shrink-0" />
    </button>
  );
}
