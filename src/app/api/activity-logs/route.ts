import { NextResponse } from "next/server";
import { getDashboardStats, listActivityLogs } from "@/lib/db";

export async function GET() {
  return NextResponse.json({
    logs: listActivityLogs(20),
    stats: getDashboardStats(),
  });
}
