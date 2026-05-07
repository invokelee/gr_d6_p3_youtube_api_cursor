import { NextResponse } from "next/server";
import { topKeywords } from "@/lib/api/video-queries";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const from = searchParams.get("from") ?? undefined;
  const to = searchParams.get("to") ?? undefined;
  const keyword = searchParams.get("keyword") ?? undefined;
  const limit = searchParams.get("limit")
    ? Number(searchParams.get("limit"))
    : undefined;

  const result = await topKeywords({
    from,
    to,
    keyword,
    limit: Number.isFinite(limit as number) ? limit : undefined,
  });
  return NextResponse.json({ keywords: result });
}
