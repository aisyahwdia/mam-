"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { SparkleButton } from "@/components/SparkleButton";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [identifier, setIdentifier] = useState("");
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const endpoint = mode === "login" ? "/api/auth/login" : "/api/auth/register";
      const payload =
        mode === "login"
          ? { identifier, password }
          : { username, email, displayName, password };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || (mode === "login" ? "Gagal masuk" : "Gagal mendaftar"));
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

  return (
    <div className="min-h-screen bg-paper-white flex items-center justify-center p-5">
      <div className="w-full max-w-[380px] flex flex-col items-center gap-5">
        {/* Top badges */}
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

        {/* Logo */}
        <img
          src="/logo.svg"
          alt="Maskot MAM!"
          className="w-40 h-40 select-none"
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

        {/* Mode Toggle */}
        <div className="w-full grid grid-cols-2 gap-2 p-1 rounded-full bg-paper-canvas border-[1.8px] border-ink-black">
          <button
            type="button"
            onClick={() => {
              setMode("login");
              setError("");
            }}
            className={`rounded-full py-2 font-display font-semibold text-sm transition-colors ${
              mode === "login"
                ? "bg-doodle-yellow border-[1.5px] border-ink-black shadow-ink-sm"
                : "text-ink-soft"
            }`}
          >
            Masuk
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("register");
              setError("");
            }}
            className={`rounded-full py-2 font-display font-semibold text-sm transition-colors ${
              mode === "register"
                ? "bg-doodle-yellow border-[1.5px] border-ink-black shadow-ink-sm"
                : "text-ink-soft"
            }`}
          >
            Daftar Akun
          </button>
        </div>

        {/* Form Card */}
        <form
          onSubmit={handleSubmit}
          className="w-full rounded-[22px] bg-paper-canvas border-[1.8px] border-ink-black shadow-ink-md p-5 space-y-3.5"
        >
          {mode === "login" ? (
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
                placeholder="nama@email.com"
                required
                className="w-full rounded-[14px] bg-paper-white border-[1.5px] border-ink-black px-3.5 py-2.5 font-body font-semibold text-sm focus:outline-none focus:shadow-ink-sm"
              />
            </div>
          ) : (
            <>
              <div className="space-y-1.5">
                <label
                  htmlFor="displayName"
                  className="block font-body font-extrabold text-[11px] tracking-wide"
                >
                  NAMA TAMPILAN
                </label>
                <input
                  id="displayName"
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="User"
                  required
                  className="w-full rounded-[14px] bg-paper-white border-[1.5px] border-ink-black px-3.5 py-2.5 font-body font-semibold text-sm focus:outline-none focus:shadow-ink-sm"
                />
              </div>
              <div className="space-y-1.5">
                <label
                  htmlFor="username"
                  className="block font-body font-extrabold text-[11px] tracking-wide"
                >
                  USERNAME
                </label>
                <input
                  id="username"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="user"
                  required
                  className="w-full rounded-[14px] bg-paper-white border-[1.5px] border-ink-black px-3.5 py-2.5 font-body font-semibold text-sm focus:outline-none focus:shadow-ink-sm"
                />
              </div>
              <div className="space-y-1.5">
                <label
                  htmlFor="email"
                  className="block font-body font-extrabold text-[11px] tracking-wide"
                >
                  EMAIL
                </label>
                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@email.com"
                  required
                  className="w-full rounded-[14px] bg-paper-white border-[1.5px] border-ink-black px-3.5 py-2.5 font-body font-semibold text-sm focus:outline-none focus:shadow-ink-sm"
                />
              </div>
            </>
          )}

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
              placeholder={mode === "login" ? "••••••••••" : "Minimal 6 karakter"}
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
            {loading
              ? "MEMPROSES..."
              : mode === "login"
              ? "MASUK JURNAL"
              : "BUAT AKUN BARU"}
          </SparkleButton>
        </form>
      </div>
    </div>
  );
}
