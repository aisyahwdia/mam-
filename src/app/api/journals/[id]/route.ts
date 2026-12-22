import { NextRequest, NextResponse } from "next/server";
import { deleteJournal, getDemoUser, getJournalById, updateJournal } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { updateJournalSchema } from "@/lib/validation";
import type { FoodCategory } from "@/lib/types";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, context: RouteContext) {
  const { id } = await context.params;
  const journal = getJournalById(id);
  if (!journal) {
    return NextResponse.json({ error: "Ulasan tidak ditemukan" }, { status: 404 });
  }
  return NextResponse.json({ journal });
}

export async function PATCH(req: NextRequest, context: RouteContext) {
  const { id } = await context.params;
  try {
    const session = await getSession();
    const actorId = session?.userId || getDemoUser().id;
    const body = await req.json();
    const parsed = updateJournalSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Payload tidak valid" },
        { status: 400 }
      );
    }

    const updated = updateJournal(id, actorId, {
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
  const actorId = session?.userId || getDemoUser().id;
  const ok = deleteJournal(id, actorId);
  if (!ok) {
    return NextResponse.json({ error: "Ulasan tidak ditemukan" }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
