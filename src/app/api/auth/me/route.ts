import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { getDashboardStats, getDemoUser } from "@/lib/db";

export async function GET() {
  const session = await getSession();
  const stats = getDashboardStats();

  if (!session) {
    return NextResponse.json({ authenticated: false, user: null, stats });
  }

  const demo = getDemoUser();
  return NextResponse.json({
    authenticated: true,
    user: {
      ...demo,
      id: session.userId,
      username: session.username,
      displayName: session.displayName,
      role: session.role,
    },
    stats,
  });
}
