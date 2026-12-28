import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { getSocialHubData } from "@/lib/db";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  }

  try {
    const data = await getSocialHubData(session.userId);
    return NextResponse.json(data);
  } catch {
    return NextResponse.json({ error: "Gagal memuat Social Hub." }, { status: 500 });
  }
}
