import { NextRequest, NextResponse } from "next/server";
import { createWishlistItem, listWishlist } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { createWishlistSchema } from "@/lib/validation";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import type { FoodCategory } from "@/lib/types";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json(
      { error: "Silakan masuk terlebih dahulu.", wishlist: [], count: 0 },
      { status: 401 }
    );
  }

  const items = await listWishlist(
    session.role === "admin" ? undefined : session.userId
  );
  return NextResponse.json({ wishlist: items, count: items.length });
}

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const rl = checkRateLimit(`wishlist:post:${ip}`, 30, 60_000);
  if (!rl.ok) {
    return NextResponse.json(
      { error: `Batas pengiriman tercapai. Coba lagi dalam ${rl.retryAfterSec} detik.` },
      { status: 429 }
    );
  }

  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json(
        { error: "Silakan masuk atau buat akun terlebih dahulu." },
        { status: 401 }
      );
    }
    const actorId = session.userId;
    const body = await req.json();
    const parsed = createWishlistSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data wishlist tidak valid" },
        { status: 400 }
      );
    }

    const item = await createWishlistItem({
      userId: actorId,
      title: parsed.data.title,
      category: parsed.data.category as FoodCategory,
      area: parsed.data.area,
      note: parsed.data.note,
      latitude: parsed.data.latitude,
      longitude: parsed.data.longitude,
      radiusMeters: parsed.data.radiusMeters,
    });

    return NextResponse.json({ item }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Gagal menambah wishlist" }, { status: 400 });
  }
}
