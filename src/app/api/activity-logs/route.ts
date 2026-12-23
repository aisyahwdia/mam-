import { NextResponse } from "next/server";
import { EMPTY_DASHBOARD_STATS, getDashboardStats, listActivityLogs } from "@/lib/db";
import { getSession } from "@/lib/auth";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json(
      {
        error: "Silakan masuk terlebih dahulu.",
        logs: [],
        stats: EMPTY_DASHBOARD_STATS,
      },
      { status: 401 }
    );
  }

  const [logs, stats] = await Promise.all([
    listActivityLogs(20, session.userId),
    getDashboardStats(session.userId),
  ]);
  return NextResponse.json({ logs, stats });
}
