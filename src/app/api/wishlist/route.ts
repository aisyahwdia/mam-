import { NextRequest, NextResponse } from "next/server";
import { createWishlistItem, listWishlist } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { createWishlistSchema } from "@/lib/validation";
import type { FoodCategory } from "@/lib/types";

export async function GET() {
  const items = await listWishlist();
  return NextResponse.json({ wishlist: items, count: items.length });
}

export async function POST(req: NextRequest) {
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
