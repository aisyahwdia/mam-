import { NextRequest, NextResponse } from "next/server";
import { deleteWishlistItem, updateWishlistItem } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { updateWishlistSchema } from "@/lib/validation";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, context: RouteContext) {
  const { id } = await context.params;
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json(
        { error: "Silakan masuk terlebih dahulu." },
        { status: 401 }
      );
    }
    const actorId = session.userId;
    const body = await req.json();
    const parsed = updateWishlistSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Payload tidak valid" },
        { status: 400 }
      );
    }

    const updated = await updateWishlistItem(id, actorId, parsed.data);
    if (!updated) {
      return NextResponse.json({ error: "Wishlist tidak ditemukan" }, { status: 404 });
    }
    return NextResponse.json({ item: updated });
  } catch {
    return NextResponse.json({ error: "Gagal memperbarui wishlist" }, { status: 400 });
  }
}

export async function DELETE(_req: NextRequest, context: RouteContext) {
  const { id } = await context.params;
  const session = await getSession();
  if (!session) {
    return NextResponse.json(
      { error: "Silakan masuk terlebih dahulu." },
      { status: 401 }
    );
  }
  const actorId = session.userId;
  const ok = await deleteWishlistItem(id, actorId);
  if (!ok) {
    return NextResponse.json({ error: "Wishlist tidak ditemukan" }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
