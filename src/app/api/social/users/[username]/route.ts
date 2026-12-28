import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { getMutualProfileByUsername } from "@/lib/db";

type RouteContext = { params: Promise<{ username: string }> };

export async function GET(_req: NextRequest, context: RouteContext) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  }

  const { username } = await context.params;
  try {
    const result = await getMutualProfileByUsername(session.userId, username);
    if (!result) {
      return NextResponse.json({ error: "Pengguna tidak ditemukan." }, { status: 404 });
    }
    return NextResponse.json(result);
  } catch {
    return NextResponse.json({ error: "Gagal memuat profil pengguna." }, { status: 500 });
  }
}
