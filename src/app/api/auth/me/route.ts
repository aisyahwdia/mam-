import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { EMPTY_DASHBOARD_STATS, getDashboardStats } from "@/lib/db";

export async function GET() {
  const session = await getSession();

  if (!session) {
    return NextResponse.json({
      authenticated: false,
      user: null,
      stats: EMPTY_DASHBOARD_STATS,
    });
  }

  const stats = await getDashboardStats(session.userId);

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
