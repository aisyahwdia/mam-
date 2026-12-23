import { NextRequest, NextResponse } from "next/server";
import { deleteWishlistItem, ForbiddenError, updateWishlistItem } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { updateWishlistSchema } from "@/lib/validation";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, context: RouteContext) {
  const ip = getClientIp(req);
  const rl = checkRateLimit(`wishlist:patch:${ip}`, 40, 60_000);
  if (!rl.ok) {
    return NextResponse.json(
      { error: `Batas pengiriman tercapai. Coba lagi dalam ${rl.retryAfterSec} detik.` },
      { status: 429 }
    );
  }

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
    const isAdmin = session.role === "admin";
    const body = await req.json();
    const parsed = updateWishlistSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Payload tidak valid" },
        { status: 400 }
      );
    }

    const updated = await updateWishlistItem(id, actorId, parsed.data, isAdmin);
    if (!updated) {
      return NextResponse.json({ error: "Wishlist tidak ditemukan" }, { status: 404 });
    }
    return NextResponse.json({ item: updated });
  } catch (err) {
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    return NextResponse.json({ error: "Gagal memperbarui wishlist" }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest, context: RouteContext) {
  const ip = getClientIp(req);
  const rl = checkRateLimit(`wishlist:delete:${ip}`, 30, 60_000);
  if (!rl.ok) {
    return NextResponse.json(
      { error: `Batas pengiriman tercapai. Coba lagi dalam ${rl.retryAfterSec} detik.` },
      { status: 429 }
    );
  }

  const { id } = await context.params;
  const session = await getSession();
  if (!session) {
    return NextResponse.json(
      { error: "Silakan masuk terlebih dahulu." },
      { status: 401 }
    );
  }
  const actorId = session.userId;
  const isAdmin = session.role === "admin";
  try {
    const ok = await deleteWishlistItem(id, actorId, isAdmin);
    if (!ok) {
      return NextResponse.json({ error: "Wishlist tidak ditemukan" }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    return NextResponse.json({ error: "Gagal menghapus wishlist" }, { status: 400 });
  }
}
