import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { followUser, unfollowUser } from "@/lib/db";
import { followSchema } from "@/lib/validation";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const rl = checkRateLimit(`social:follow:${ip}`, 40, 60_000);
  if (!rl.ok) {
    return NextResponse.json(
      { error: `Terlalu cepat. Coba lagi dalam ${rl.retryAfterSec} detik.` },
      { status: 429 }
    );
  }

  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = followSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "ID pengguna tidak valid." },
        { status: 400 }
      );
    }
    const res = await followUser(session.userId, parsed.data.targetUserId);
    return NextResponse.json(res);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Gagal mengikuti pengguna.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  const ip = getClientIp(req);
  const rl = checkRateLimit(`social:unfollow:${ip}`, 40, 60_000);
  if (!rl.ok) {
    return NextResponse.json(
      { error: `Terlalu cepat. Coba lagi dalam ${rl.retryAfterSec} detik.` },
      { status: 429 }
    );
  }

  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = followSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "ID pengguna tidak valid." },
        { status: 400 }
      );
    }
    await unfollowUser(session.userId, parsed.data.targetUserId);
    return NextResponse.json({ ok: true, isMutual: false });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Gagal berhenti mengikuti.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
