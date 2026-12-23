import { NextResponse } from "next/server";
import { getDashboardStats, listActivityLogs } from "@/lib/db";

export async function GET() {
  const [logs, stats] = await Promise.all([
    listActivityLogs(20),
    getDashboardStats(),
  ]);
  return NextResponse.json({ logs, stats });
}
