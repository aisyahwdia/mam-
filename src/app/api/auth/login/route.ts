import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { findUserByIdentifier, getDemoUser } from "@/lib/db";
import { createSessionToken, getSessionCookieConfig } from "@/lib/auth";
import { loginSchema } from "@/lib/validation";
import { checkRateLimit } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for") || "local";
  const rl = checkRateLimit(`login:${ip}`, 15, 60_000);
  if (!rl.ok) {
    return NextResponse.json(
      { error: `Terlalu banyak percobaan login. Coba lagi dalam ${rl.retryAfterSec} detik.` },
      { status: 429 }
    );
  }

  try {
    const body = await req.json();

    // Guest demo mode shortcut (still issues real HTTP-only signed JWT cookie!)
    if (body?.guest === true) {
      const demo = getDemoUser();
      const token = await createSessionToken({
        userId: demo.id,
        username: demo.username,
        displayName: demo.displayName,
        role: demo.role,
      });
      const res = NextResponse.json({ user: demo, guest: true });
      res.cookies.set(getSessionCookieConfig(token));
      return res;
    }

    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Input tidak valid" },
        { status: 400 }
      );
    }

    const user = findUserByIdentifier(parsed.data.identifier);
    if (!user || !bcrypt.compareSync(parsed.data.password, user.passwordHash)) {
      return NextResponse.json(
        { error: "Username/email atau password salah. Demo: demo@mam.id / mam12345" },
        { status: 401 }
      );
    }

    const token = await createSessionToken({
      userId: user.id,
      username: user.username,
      displayName: user.displayName,
      role: user.role,
    });

    const { passwordHash: _pw, ...safeUser } = user;
    void _pw;
    const res = NextResponse.json({ user: safeUser });
    res.cookies.set(getSessionCookieConfig(token));
    return res;
  } catch {
    return NextResponse.json({ error: "Permintaan login gagal diproses" }, { status: 400 });
  }
}
