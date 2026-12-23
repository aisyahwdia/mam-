import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { getDashboardStats } from "@/lib/db";

export async function GET() {
  const session = await getSession();
  const stats = await getDashboardStats();

  if (!session) {
    return NextResponse.json({ authenticated: false, user: null, stats });
  }

  return NextResponse.json({
    authenticated: true,
    user: {
      id: session.userId,
      username: session.username,
      displayName: session.displayName,
      title: session.displayName,
      role: session.role,
    },
    stats,
  });
}
