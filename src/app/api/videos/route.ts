import { NextResponse } from "next/server";
import { listVideos } from "@/lib/api/video-queries";
import { runCollection } from "@/lib/collector/run";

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
  const normalizedPage = Number.isFinite(page as number) ? Number(page) : 1;
  const normalizedKeyword = keyword?.trim();

  // User search should primarily hit YouTube, then use DB as cached view.
  // Trigger lightweight ingest on first page query so results appear immediately.
  if (normalizedKeyword && normalizedPage === 1) {
    await runCollection({
      q: normalizedKeyword,
      maxSearchPages: 2,
      publishedAfterOverride: null,
      updateWatermark: false,
    });
  }

  const result = await listVideos({
    from,
    to,
    keyword: normalizedKeyword,
    channelId,
    page: normalizedPage,
    limit: Number.isFinite(limit as number) ? limit : undefined,
    sort,
    order,
  });

  return NextResponse.json(result);
}
