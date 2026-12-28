import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { searchUsersForSocial } from "@/lib/db";

export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q") || "";

  try {
    const users = await searchUsersForSocial(session.userId, q);
    return NextResponse.json({ users });
  } catch {
    return NextResponse.json({ error: "Gagal mencari pengguna." }, { status: 500 });
  }
}
