import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { EMPTY_DASHBOARD_STATS, getDashboardStats, getUserById } from "@/lib/db";

export async function GET() {
  const session = await getSession();

  if (!session) {
    return NextResponse.json({
      authenticated: false,
      user: null,
      stats: EMPTY_DASHBOARD_STATS,
    });
  }

  const [freshUser, stats] = await Promise.all([
    getUserById(session.userId),
    getDashboardStats(session.userId),
  ]);

  return NextResponse.json({
    authenticated: true,
    user: {
      id: session.userId,
      username: freshUser?.username || session.username,
      displayName: freshUser?.displayName || session.displayName,
      title: freshUser?.displayName || session.displayName,
      role: freshUser?.role || session.role,
      avatarUrl: freshUser?.avatarUrl ?? null,
    },
    stats,
  });
}
