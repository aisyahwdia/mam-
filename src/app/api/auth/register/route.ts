import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { createUser, findUserByIdentifier } from "@/lib/db";
import { createSessionToken, getSessionCookieConfig } from "@/lib/auth";
import { registerSchema } from "@/lib/validation";
import { checkRateLimit } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for") || "local";
  const rl = checkRateLimit(`register:${ip}`, 10, 60_000);
  if (!rl.ok) {
    return NextResponse.json(
      { error: `Terlalu banyak percobaan daftar. Coba lagi dalam ${rl.retryAfterSec} detik.` },
      { status: 429 }
    );
  }

  try {
    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data pendaftaran tidak valid" },
        { status: 400 }
      );
    }

    const existingEmail = await findUserByIdentifier(parsed.data.email);
    const existingUsername = await findUserByIdentifier(parsed.data.username);
    if (existingEmail || existingUsername) {
      return NextResponse.json(
        { error: "Username atau email sudah terdaftar." },
        { status: 409 }
      );
    }

    const passwordHash = bcrypt.hashSync(parsed.data.password, 10);
    const user = await createUser({
      username: parsed.data.username,
      email: parsed.data.email,
      displayName: parsed.data.displayName,
      passwordHash,
      role: "user",
    });

    const token = await createSessionToken({
      userId: user.id,
      username: user.username,
      displayName: user.displayName,
      role: user.role,
    });

    const res = NextResponse.json({ user }, { status: 201 });
    res.cookies.set(getSessionCookieConfig(token));
    return res;
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : typeof err === "object" && err !== null && "message" in err
        ? String((err as { message: unknown }).message)
        : "Pendaftaran gagal diproses";
    console.error("REGISTER_ERROR:", err);
    return NextResponse.json(
      { error: `Pendaftaran gagal: ${message}` },
      { status: 500 }
    );
  }
}
