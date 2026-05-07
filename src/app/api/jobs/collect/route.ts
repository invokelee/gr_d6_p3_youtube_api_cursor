import { NextRequest, NextResponse } from "next/server";
import { runCollection } from "@/lib/collector/run";
import { isCollectAuthorized } from "@/lib/jobs/collect-auth";

export async function POST(request: NextRequest) {
  if (!isCollectAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let q: string | undefined;
  try {
    const body = await request.json();
    if (body && typeof body.q === "string") q = body.q;
  } catch {
    /* empty body */
  }

  const result = await runCollection(q ? { q } : {});
  return NextResponse.json(result);
}
