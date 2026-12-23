import { NextRequest, NextResponse } from "next/server";
import { createJournal, listJournals } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { createJournalSchema } from "@/lib/validation";
import { checkRateLimit } from "@/lib/rate-limit";
import type { FoodCategory } from "@/lib/types";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const search = searchParams.get("search") || undefined;
  const category = searchParams.get("category") || undefined;

  const journals = await listJournals({ search, category });
  return NextResponse.json({ journals, count: journals.length });
}

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for") || "local";
  const rl = checkRateLimit(`journals:post:${ip}`, 30, 60_000);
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
    const parsed = createJournalSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data jurnal tidak valid" },
        { status: 400 }
      );
    }

    const record = await createJournal({
      userId: actorId,
      title: parsed.data.title,
      category: parsed.data.category as FoodCategory,
      status: parsed.data.status,
      latitude: parsed.data.latitude,
      longitude: parsed.data.longitude,
      rating: parsed.data.rating,
      area: parsed.data.area,
      address: parsed.data.address,
      city: parsed.data.city,
      pricePerPortion: parsed.data.pricePerPortion,
      note: parsed.data.note,
      stats: parsed.data.stats,
      photos: parsed.data.photos,
      artKey: parsed.data.artKey,
    });

    return NextResponse.json({ journal: record }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Gagal menyimpan jurnal" }, { status: 400 });
  }
}
