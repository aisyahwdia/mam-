"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { SparkleButton } from "@/components/SparkleButton";

export default function LoginPage() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState("demo@mam.id");
  const [password, setPassword] = useState("mam12345");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal masuk");
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setError("Koneksi bermasalah, coba lagi.");
    } finally {
      setLoading(false);
    }
  }

  async function handleGuest() {
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ guest: true }),
      });
      if (res.ok) {
        router.push("/");
        router.refresh();
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-paper-white flex items-center justify-center p-5">
      <div className="w-full max-w-[380px] flex flex-col items-center gap-5">
        {/* Top badges matching Figma 01! */}
        <div className="w-full flex items-center justify-between">
          <span className="rounded-full bg-doodle-yellow border-[1.5px] border-ink-black px-3 py-1 font-body font-extrabold text-[10px]">
            PWA · Offline Ready
          </span>
          <span className="font-doodle font-bold text-base text-ink-soft">
            vol. 01
          </span>
        </div>

        {/* Speech Bubble */}
        <div className="rounded-[18px] bg-paper-white border-[1.8px] border-ink-black shadow-ink-sm px-4 py-2 font-doodle font-bold text-lg text-center">
          “mau catat makan enak apa hari ini?”
        </div>

        {/* Chosen Egg Mascot Logo */}
        <img
          src="/logo.svg"
          alt="Maskot MAM!"
          className="w-44 h-44 select-none"
        />

        {/* Title */}
        <div className="text-center -mt-2">
          <h1 className="font-display font-bold text-[44px] leading-none tracking-wide">
            MAM!
          </h1>
          <p className="font-body font-bold text-[13px] text-ink-soft mt-1.5">
            personal culinary journal &amp; food map
          </p>
        </div>

        {/* Form Card */}
        <form
          onSubmit={handleLogin}
          className="w-full rounded-[22px] bg-paper-canvas border-[1.8px] border-ink-black shadow-ink-md p-5 space-y-3.5"
        >
          <div className="space-y-1.5">
            <label
              htmlFor="identifier"
              className="block font-body font-extrabold text-[11px] tracking-wide"
            >
              USERNAME / EMAIL
            </label>
            <input
              id="identifier"
              type="text"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="jurnal@makan.id"
              required
              className="w-full rounded-[14px] bg-paper-white border-[1.5px] border-ink-black px-3.5 py-2.5 font-body font-semibold text-sm focus:outline-none focus:shadow-ink-sm"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="password"
              className="block font-body font-extrabold text-[11px] tracking-wide"
            >
              PASSWORD
            </label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••••"
              required
              className="w-full rounded-[14px] bg-paper-white border-[1.5px] border-ink-black px-3.5 py-2.5 font-body font-semibold text-sm focus:outline-none focus:shadow-ink-sm"
            />
          </div>

          {error && (
            <p className="rounded-xl bg-doodle-yellow border-[1.4px] border-ink-black px-3 py-2 font-body font-bold text-xs">
              {error}
            </p>
          )}

          <SparkleButton
            type="submit"
            size="lg"
            disabled={loading}
            className="w-full"
          >
            {loading ? "MEMPROSES..." : "MASUK JURNAL"}
          </SparkleButton>
        </form>

        <button
          type="button"
          onClick={handleGuest}
          disabled={loading}
          className="font-body text-xs text-ink-soft"
        >
          Baru pertama mampir?{" "}
          <span className="font-extrabold text-ink-black underline underline-offset-2">
            Coba Mode Tamu →
          </span>
        </button>
      </div>
    </div>
  );
}
