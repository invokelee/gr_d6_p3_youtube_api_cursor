import { NextResponse } from "next/server";
import { listVideos } from "@/lib/api/video-queries";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const from = searchParams.get("from") ?? undefined;
  const to = searchParams.get("to") ?? undefined;
  const keyword = searchParams.get("keyword") ?? undefined;
  const channelId = searchParams.get("channelId") ?? undefined;
  const page = searchParams.get("page")
    ? Number(searchParams.get("page"))
    : undefined;
  const limit = searchParams.get("limit")
    ? Number(searchParams.get("limit"))
    : undefined;
  const sort =
    searchParams.get("sort") === "view_count"
      ? "view_count"
      : "published_at";
  const order = searchParams.get("order") === "asc" ? "asc" : "desc";

  const result = listVideos({
    from,
    to,
    keyword,
    channelId,
    page: Number.isFinite(page as number) ? page : undefined,
    limit: Number.isFinite(limit as number) ? limit : undefined,
    sort,
    order,
  });

  return NextResponse.json(result);
}
