import { NextResponse } from "next/server";
import { insightsSummary } from "@/lib/api/video-queries";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const from = searchParams.get("from") ?? undefined;
  const to = searchParams.get("to") ?? undefined;
  const keyword = searchParams.get("keyword") ?? undefined;

  const result = await insightsSummary({ from, to, keyword });
  return NextResponse.json(result);
}
