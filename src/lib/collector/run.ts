import { eq } from "drizzle-orm";
import {
  analysisResults,
  collectionJobs,
  getDb,
  videos,
} from "@/lib/db";
import { analyzeVideoText } from "@/lib/analyzer";
import {
  chunk,
  getVideoDetails,
  searchVideos,
} from "@/lib/youtube/client";
import type { YouTubeVideoItem } from "@/lib/youtube/types";
import {
  defaultPublishedAfter,
  getWatermarkIsoForQuery,
  setWatermarkIsoForQuery,
} from "./state";

const DEFAULT_QUERY =
  "김혜성 다저스 OR Kim Hye Seong Dodgers";

function pickThumbnail(v: YouTubeVideoItem): string | null {
  const t = v.snippet?.thumbnails;
  return t?.high?.url ?? t?.medium?.url ?? t?.default?.url ?? null;
}

function parseIntSafe(s: string | undefined): number | null {
  if (s === undefined || s === "") return null;
  const n = Number.parseInt(s, 10);
  return Number.isFinite(n) ? n : null;
}

export type CollectOptions = {
  /** Override search query */
  q?: string;
  /** Max search.list pages per run (quota guard) */
  maxSearchPages?: number;
  /** Force publishedAfter value. Set null to disable publishedAfter filter. */
  publishedAfterOverride?: string | null;
  /** Whether to persist incremental watermark for this run. */
  updateWatermark?: boolean;
};

export type CollectResult = {
  jobId: number;
  fetchedCount: number;
  status: "success" | "failed" | "partial";
  errorMessage?: string;
};

/**
 * Runs search → videos.list → upsert → analysis upsert per video.
 */
export async function runCollection(
  options: CollectOptions = {},
): Promise<CollectResult> {
  const db = await getDb();
  const startedAt = new Date().toISOString();
  const q = options.q ?? process.env.YOUTUBE_SEARCH_QUERY ?? DEFAULT_QUERY;
  const maxPages =
    options.maxSearchPages ??
    Number(process.env.MAX_SEARCH_PAGES ?? 5);
  const updateWatermark = options.updateWatermark ?? true;

  const [jobInsert] = await db
    .insert(collectionJobs)
    .values({
      startedAt,
      status: "partial",
      fetchedCount: 0,
    })
    .returning({ id: collectionJobs.id });

  const jobId = jobInsert!.id;
  let fetchedCount = 0;
  let lastError: string | undefined;

  try {
    const watermark = await getWatermarkIsoForQuery(q);
    const publishedAfter =
      options.publishedAfterOverride === undefined
        ? (watermark ?? defaultPublishedAfter())
        : options.publishedAfterOverride;

    const videoIds = new Set<string>();
    let pageToken: string | undefined;
    let pages = 0;

    while (pages < maxPages) {
      const searchRes = await searchVideos({
        q,
        publishedAfter: publishedAfter ?? undefined,
        maxResults: 50,
        pageToken,
      });
      if (searchRes.error?.message) {
        throw new Error(searchRes.error.message);
      }
      const items = searchRes.items ?? [];
      for (const it of items) {
        const vid = it.id?.videoId;
        if (vid) videoIds.add(vid);
      }
      pageToken = searchRes.nextPageToken;
      pages += 1;
      if (!pageToken) break;
    }

    const ids = [...videoIds];
    const now = new Date().toISOString();

    for (const batch of chunk(ids, 50)) {
      const details = await getVideoDetails(batch);
      const list = details.items ?? [];
      for (const v of list) {
        const yid = v.id;
        if (!yid) continue;
        const snippet = v.snippet;
        const publishedAt = snippet?.publishedAt;
        if (!publishedAt) continue;

        const thumb = pickThumbnail(v);
        const viewCount = parseIntSafe(v.statistics?.viewCount);
        const likeCount = parseIntSafe(v.statistics?.likeCount);
        const commentCount = parseIntSafe(v.statistics?.commentCount);

        await db
          .insert(videos)
          .values({
            youtubeVideoId: yid,
            title: snippet?.title ?? "",
            description: snippet?.description ?? null,
            channelId: snippet?.channelId ?? null,
            channelTitle: snippet?.channelTitle ?? null,
            publishedAt,
            viewCount,
            likeCount,
            commentCount,
            thumbnailUrl: thumb,
            collectedAt: now,
            updatedAt: now,
          })
          .onConflictDoUpdate({
            target: videos.youtubeVideoId,
            set: {
              title: snippet?.title ?? "",
              description: snippet?.description ?? null,
              channelId: snippet?.channelId ?? null,
              channelTitle: snippet?.channelTitle ?? null,
              publishedAt,
              viewCount,
              likeCount,
              commentCount,
              thumbnailUrl: thumb,
              updatedAt: now,
            },
          });

        const vrows = await db
          .select({ id: videos.id })
          .from(videos)
          .where(eq(videos.youtubeVideoId, yid))
          .limit(1);

        const videoPk = vrows[0]?.id;
        if (!videoPk) continue;

        fetchedCount += 1;

        const text = `${snippet?.title ?? ""}\n${snippet?.description ?? ""}`;
        const analysis = analyzeVideoText(text);

        await db
          .insert(analysisResults)
          .values({
            videoId: videoPk,
            language: analysis.language,
            keywords: analysis.keywords,
            sentimentLabel: analysis.sentimentLabel,
            sentimentScore: analysis.sentimentScore,
            summaryText: analysis.summaryText,
            topicTags: analysis.topicTags,
            analyzedAt: now,
          })
          .onConflictDoUpdate({
            target: analysisResults.videoId,
            set: {
              language: analysis.language,
              keywords: analysis.keywords,
              sentimentLabel: analysis.sentimentLabel,
              sentimentScore: analysis.sentimentScore,
              summaryText: analysis.summaryText,
              topicTags: analysis.topicTags,
              analyzedAt: now,
            },
          });
      }
    }

    const endedAt = new Date().toISOString();
    if (updateWatermark) {
      await setWatermarkIsoForQuery(endedAt, q);
    }

    await db
      .update(collectionJobs)
      .set({
        endedAt,
        status: "success",
        fetchedCount,
        errorMessage: null,
      })
      .where(eq(collectionJobs.id, jobId));

    return { jobId, fetchedCount, status: "success" };
  } catch (e) {
    lastError = e instanceof Error ? e.message : String(e);
    const endedAt = new Date().toISOString();
    await db
      .update(collectionJobs)
      .set({
        endedAt,
        status: fetchedCount > 0 ? "partial" : "failed",
        fetchedCount,
        errorMessage: lastError,
      })
      .where(eq(collectionJobs.id, jobId));

    return {
      jobId,
      fetchedCount,
      status: fetchedCount > 0 ? "partial" : "failed",
      errorMessage: lastError,
    };
  }
}
