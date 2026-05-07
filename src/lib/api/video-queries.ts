import {
  and,
  asc,
  desc,
  eq,
  gte,
  like,
  lte,
  or,
  sql,
} from "drizzle-orm";
import { analysisResults, getDb, videos } from "@/lib/db";

export type VideoListQuery = {
  from?: string;
  to?: string;
  keyword?: string;
  channelId?: string;
  page?: number;
  limit?: number;
  sort?: "published_at" | "view_count";
  order?: "asc" | "desc";
};

export function listVideos(q: VideoListQuery) {
  const db = getDb();
  const page = Math.max(1, q.page ?? 1);
  const limit = Math.min(100, Math.max(1, q.limit ?? 20));
  const offset = (page - 1) * limit;

  const conditions = [];
  if (q.from) {
    conditions.push(gte(videos.publishedAt, q.from));
  }
  if (q.to) {
    conditions.push(lte(videos.publishedAt, q.to));
  }
  if (q.channelId) {
    conditions.push(eq(videos.channelId, q.channelId));
  }
  if (q.keyword) {
    const pat = `%${q.keyword}%`;
    conditions.push(
      or(like(videos.title, pat), like(videos.description, pat)),
    );
  }

  const whereClause =
    conditions.length > 0 ? and(...conditions) : undefined;

  const sortCol =
    q.sort === "view_count" ? videos.viewCount : videos.publishedAt;
  const ord = q.order === "asc" ? asc(sortCol) : desc(sortCol);

  const rows = db
    .select({
      id: videos.id,
      youtubeVideoId: videos.youtubeVideoId,
      title: videos.title,
      channelTitle: videos.channelTitle,
      channelId: videos.channelId,
      publishedAt: videos.publishedAt,
      viewCount: videos.viewCount,
      thumbnailUrl: videos.thumbnailUrl,
      sentimentLabel: analysisResults.sentimentLabel,
      sentimentScore: analysisResults.sentimentScore,
    })
    .from(videos)
    .leftJoin(analysisResults, eq(videos.id, analysisResults.videoId))
    .where(whereClause)
    .orderBy(ord)
    .limit(limit)
    .offset(offset)
    .all();

  const countRow = db
    .select({ n: sql<number>`count(*)` })
    .from(videos)
    .where(whereClause)
    .get();

  const total = Number(countRow?.n ?? 0);

  return {
    data: rows,
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit) || 1,
  };
}

export function getVideoByIdParam(idParam: string) {
  const db = getDb();
  const numeric = Number.parseInt(idParam, 10);
  const byPk =
    Number.isFinite(numeric) && String(numeric) === idParam
      ? db
          .select()
          .from(videos)
          .where(eq(videos.id, numeric))
          .get()
      : undefined;

  const row =
    byPk ??
    db
      .select()
      .from(videos)
      .where(eq(videos.youtubeVideoId, idParam))
      .get();

  if (!row) return null;

  const analysis = db
    .select()
    .from(analysisResults)
    .where(eq(analysisResults.videoId, row.id))
    .get();

  return { video: row, analysis: analysis ?? null };
}

export type TrendMetric = "mentions" | "sentiment" | "views";

export type TrendsQuery = {
  from?: string;
  to?: string;
  keyword?: string;
  metric: TrendMetric;
};

export function insightsTrends(q: TrendsQuery) {
  const db = getDb();
  const from = q.from;
  const to = q.to;

  const conditions = [];
  if (from) conditions.push(gte(videos.publishedAt, from));
  if (to) conditions.push(lte(videos.publishedAt, to));
  if (q.keyword) {
    const pat = `%${q.keyword}%`;
    conditions.push(or(like(videos.title, pat), like(videos.description, pat)));
  }
  const whereClause =
    conditions.length > 0 ? and(...conditions) : undefined;

  const dayExpr = sql<string>`strftime('%Y-%m-%d', ${videos.publishedAt})`;

  if (q.metric === "mentions") {
    const rows = db
      .select({
        day: dayExpr,
        value: sql<number>`count(*)`,
      })
      .from(videos)
      .where(whereClause)
      .groupBy(dayExpr)
      .orderBy(asc(dayExpr))
      .all();
    return {
      metric: q.metric,
      points: rows.map((r) => ({
        date: r.day,
        value: Number(r.value),
      })),
    };
  }

  if (q.metric === "views") {
    const rows = db
      .select({
        day: dayExpr,
        value: sql<number>`coalesce(sum(${videos.viewCount}), 0)`,
      })
      .from(videos)
      .where(whereClause)
      .groupBy(dayExpr)
      .orderBy(asc(dayExpr))
      .all();
    return {
      metric: q.metric,
      points: rows.map((r) => ({
        date: r.day,
        value: Number(r.value),
      })),
    };
  }

  const rows = db
    .select({
      day: dayExpr,
      value: sql<number>`avg(${analysisResults.sentimentScore})`,
    })
    .from(videos)
    .innerJoin(analysisResults, eq(videos.id, analysisResults.videoId))
    .where(whereClause)
    .groupBy(dayExpr)
    .orderBy(asc(dayExpr))
    .all();

  return {
    metric: q.metric,
    points: rows.map((r) => ({
      date: r.day,
      value: r.value === null ? 0 : Number(r.value),
    })),
  };
}

export function topKeywords(q: {
  from?: string;
  to?: string;
  keyword?: string;
  limit?: number;
}) {
  const db = getDb();
  const conditions = [];
  if (q.from) conditions.push(gte(videos.publishedAt, q.from));
  if (q.to) conditions.push(lte(videos.publishedAt, q.to));
  if (q.keyword) {
    const pat = `%${q.keyword}%`;
    conditions.push(or(like(videos.title, pat), like(videos.description, pat)));
  }
  const whereClause =
    conditions.length > 0 ? and(...conditions) : undefined;
  const lim = Math.min(50, Math.max(1, q.limit ?? 10));

  const rows = db
    .select({ keywords: analysisResults.keywords })
    .from(analysisResults)
    .innerJoin(videos, eq(videos.id, analysisResults.videoId))
    .where(whereClause)
    .all();

  const freq = new Map<string, number>();
  for (const r of rows) {
    for (const k of r.keywords ?? []) {
      freq.set(k, (freq.get(k) ?? 0) + 1);
    }
  }

  return [...freq.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, lim)
    .map(([keyword, count]) => ({ keyword, count }));
}

export function insightsSummary(q: { from?: string; to?: string; keyword?: string }) {
  const db = getDb();
  const conditions = [];
  if (q.from) conditions.push(gte(videos.publishedAt, q.from));
  if (q.to) conditions.push(lte(videos.publishedAt, q.to));
  if (q.keyword) {
    const pat = `%${q.keyword}%`;
    conditions.push(or(like(videos.title, pat), like(videos.description, pat)));
  }
  const whereClause =
    conditions.length > 0 ? and(...conditions) : undefined;

  const mentionsRow = db
    .select({ n: sql<number>`count(*)` })
    .from(videos)
    .where(whereClause)
    .get();

  const viewsRow = db
    .select({
      s: sql<number>`coalesce(sum(${videos.viewCount}), 0)`,
    })
    .from(videos)
    .where(whereClause)
    .get();

  const sentRow = db
    .select({
      a: sql<number>`avg(${analysisResults.sentimentScore})`,
    })
    .from(videos)
    .innerJoin(analysisResults, eq(videos.id, analysisResults.videoId))
    .where(whereClause)
    .get();

  return {
    totalMentions: Number(mentionsRow?.n ?? 0),
    totalViews: Number(viewsRow?.s ?? 0),
    avgSentiment:
      sentRow?.a === null || sentRow?.a === undefined
        ? 0
        : Number(sentRow.a),
  };
}
