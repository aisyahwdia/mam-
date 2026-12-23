import { NextRequest, NextResponse } from "next/server";
import { deleteJournal, getJournalById, updateJournal } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { updateJournalSchema } from "@/lib/validation";
import type { FoodCategory } from "@/lib/types";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, context: RouteContext) {
  const { id } = await context.params;
  const journal = await getJournalById(id);
  if (!journal) {
    return NextResponse.json({ error: "Ulasan tidak ditemukan" }, { status: 404 });
  }
  return NextResponse.json({ journal });
}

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
    const parsed = updateJournalSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Payload tidak valid" },
        { status: 400 }
      );
    }

    const updated = await updateJournal(id, actorId, {
      ...parsed.data,
      category: parsed.data.category as FoodCategory | undefined,
    });
    if (!updated) {
      return NextResponse.json({ error: "Ulasan tidak ditemukan" }, { status: 404 });
    }
    return NextResponse.json({ journal: updated });
  } catch {
    return NextResponse.json({ error: "Gagal memperbarui ulasan" }, { status: 400 });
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
  const ok = await deleteJournal(id, actorId);
  if (!ok) {
    return NextResponse.json({ error: "Ulasan tidak ditemukan" }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
