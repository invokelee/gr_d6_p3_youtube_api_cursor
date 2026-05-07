import { NextRequest, NextResponse } from "next/server";
import { runCollection } from "@/lib/collector/run";
import { isCollectAuthorized } from "@/lib/jobs/collect-auth";

/**
 * Vercel Cron invokes this path with GET and `Authorization: Bearer <CRON_SECRET>`.
 * Manual collection with a body or POST remains on `/api/jobs/collect`.
 */
export async function GET(request: NextRequest) {
  if (!isCollectAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const result = await runCollection();
  return NextResponse.json(result);
}
