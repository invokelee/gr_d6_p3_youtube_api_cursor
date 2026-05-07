import { NextResponse } from "next/server";
import { listVideos } from "@/lib/api/video-queries";
import { runCollection } from "@/lib/collector/run";
import { getVideoDetails, searchVideos } from "@/lib/youtube/client";

function parseIntSafe(s: string | undefined): number | null {
  if (s === undefined || s === "") return null;
  const n = Number.parseInt(s, 10);
  return Number.isFinite(n) ? n : null;
}

function pickThumbnail(v: {
  snippet?: {
    thumbnails?: {
      high?: { url?: string };
      medium?: { url?: string };
      default?: { url?: string };
    };
  };
}): string | null {
  const t = v.snippet?.thumbnails;
  return t?.high?.url ?? t?.medium?.url ?? t?.default?.url ?? null;
}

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

  // User search is YouTube-first: return page-1 results immediately.
  // DB sync runs in background to enrich analytics and later pagination.
  if (normalizedKeyword && normalizedPage === 1) {
    const live = await searchVideos({
      q: normalizedKeyword,
      maxResults: Number.isFinite(limit as number) ? Number(limit) : 12,
    });
    const ids = (live.items ?? [])
      .map((it) => it.id?.videoId)
      .filter((id): id is string => Boolean(id));
    const details = await getVideoDetails(ids);
    const rows = (details.items ?? []).map((v) => {
      const s = v.snippet;
      return {
        id: v.id ?? "",
        youtubeVideoId: v.id ?? "",
        title: s?.title ?? "",
        channelTitle: s?.channelTitle ?? null,
        channelId: s?.channelId ?? null,
        publishedAt: s?.publishedAt ?? new Date().toISOString(),
        viewCount: parseIntSafe(v.statistics?.viewCount),
        thumbnailUrl: pickThumbnail(v),
        sentimentLabel: null,
        sentimentScore: null,
      };
    });

    void runCollection({
      q: normalizedKeyword,
      maxSearchPages: 2,
      publishedAfterOverride: null,
      updateWatermark: false,
    }).catch((err) => {
      console.error("[videos] background collect failed", err);
    });

    return NextResponse.json({
      data: rows,
      page: 1,
      limit: Number.isFinite(limit as number) ? Number(limit) : 12,
      total: rows.length,
      totalPages: 1,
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
