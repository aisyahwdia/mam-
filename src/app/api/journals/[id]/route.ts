import { NextRequest, NextResponse } from "next/server";
import {
  areMutuals,
  deleteJournal,
  ForbiddenError,
  getJournalById,
  getUserById,
  updateJournal,
} from "@/lib/db";
import { getSession } from "@/lib/auth";
import { updateJournalSchema } from "@/lib/validation";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import type { FoodCategory } from "@/lib/types";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, context: RouteContext) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json(
      { error: "Silakan masuk terlebih dahulu." },
      { status: 401 }
    );
  }

  const { id } = await context.params;
  const journal = await getJournalById(id);
  if (!journal) {
    return NextResponse.json({ error: "Ulasan tidak ditemukan" }, { status: 404 });
  }
  const isOwner = journal.userId === session.userId;
  const isAdmin = session.role === "admin";
  const isMutual = !isOwner && !isAdmin ? await areMutuals(session.userId, journal.userId) : false;

  if (!isOwner && !isAdmin && !isMutual) {
    return NextResponse.json({ error: "Akses ditolak" }, { status: 403 });
  }

  const authorUser = await getUserById(journal.userId);
  return NextResponse.json({
    journal,
    isOwner,
    author: authorUser
      ? {
          id: authorUser.id,
          username: authorUser.username,
          displayName: authorUser.displayName,
          avatarUrl: authorUser.avatarUrl ?? null,
        }
      : null,
  });
}

export async function PATCH(req: NextRequest, context: RouteContext) {
  const ip = getClientIp(req);
  const rl = checkRateLimit(`journals:patch:${ip}`, 40, 60_000);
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
    const parsed = updateJournalSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Payload tidak valid" },
        { status: 400 }
      );
    }

    const updated = await updateJournal(
      id,
      actorId,
      {
        ...parsed.data,
        category: parsed.data.category as FoodCategory | undefined,
      },
      isAdmin
    );
    if (!updated) {
      return NextResponse.json({ error: "Ulasan tidak ditemukan" }, { status: 404 });
    }
    return NextResponse.json({ journal: updated });
  } catch (err) {
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    return NextResponse.json({ error: "Gagal memperbarui ulasan" }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest, context: RouteContext) {
  const ip = getClientIp(req);
  const rl = checkRateLimit(`journals:delete:${ip}`, 30, 60_000);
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
    const ok = await deleteJournal(id, actorId, isAdmin);
    if (!ok) {
      return NextResponse.json({ error: "Ulasan tidak ditemukan" }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof ForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    return NextResponse.json({ error: "Gagal menghapus ulasan" }, { status: 400 });
  }
}
