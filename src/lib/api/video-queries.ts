import {
  and,
  asc,
  count,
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

function dayBucketExpr() {
  return sql<string>`to_char((${videos.publishedAt})::timestamptz, 'YYYY-MM-DD')`;
}

function keywordCondition(rawKeyword?: string) {
  const keyword = rawKeyword?.trim();
  if (!keyword) return undefined;

  const phrasePattern = `%${keyword}%`;
  const tokens = keyword
    .split(/\s+/)
    .map((t) => t.trim())
    .filter(
      (t) =>
        t.length > 0 &&
        t.toUpperCase() !== "OR" &&
        t.toUpperCase() !== "AND",
    );

  const tokenConditions = tokens.map((t) =>
    or(like(videos.title, `%${t}%`), like(videos.description, `%${t}%`)),
  );

  return or(
    or(like(videos.title, phrasePattern), like(videos.description, phrasePattern)),
    ...tokenConditions,
  );
}

export async function listVideos(q: VideoListQuery) {
  const db = await getDb();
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
  const keywordCond = keywordCondition(q.keyword);
  if (keywordCond) conditions.push(keywordCond);

  const whereClause =
    conditions.length > 0 ? and(...conditions) : undefined;

  const sortCol =
    q.sort === "view_count" ? videos.viewCount : videos.publishedAt;
  const ord = q.order === "asc" ? asc(sortCol) : desc(sortCol);

  const rows = await db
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
    .offset(offset);

  const [countRow] = await db
    .select({ n: count() })
    .from(videos)
    .where(whereClause);

  const total = Number(countRow?.n ?? 0);

  return {
    data: rows,
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit) || 1,
  };
}

export async function getVideoByIdParam(idParam: string) {
  const db = await getDb();
  const numeric = Number.parseInt(idParam, 10);
  const byPkRows =
    Number.isFinite(numeric) && String(numeric) === idParam
      ? await db
          .select()
          .from(videos)
          .where(eq(videos.id, numeric))
          .limit(1)
      : [];

  const byPk = byPkRows[0];

  const fallbackRows = byPk
    ? []
    : await db
        .select()
        .from(videos)
        .where(eq(videos.youtubeVideoId, idParam))
        .limit(1);

  const row = byPk ?? fallbackRows[0];

  if (!row) return null;

  const analysisRows = await db
    .select()
    .from(analysisResults)
    .where(eq(analysisResults.videoId, row.id))
    .limit(1);

  const analysis = analysisRows[0];

  return { video: row, analysis: analysis ?? null };
}

export type TrendMetric = "mentions" | "sentiment" | "views";

export type TrendsQuery = {
  from?: string;
  to?: string;
  keyword?: string;
  metric: TrendMetric;
};

export async function insightsTrends(q: TrendsQuery) {
  const db = await getDb();
  const from = q.from;
  const to = q.to;

  const conditions = [];
  if (from) conditions.push(gte(videos.publishedAt, from));
  if (to) conditions.push(lte(videos.publishedAt, to));
  const keywordCond = keywordCondition(q.keyword);
  if (keywordCond) conditions.push(keywordCond);
  const whereClause =
    conditions.length > 0 ? and(...conditions) : undefined;

  const dayExpr = dayBucketExpr();

  if (q.metric === "mentions") {
    const rows = await db
      .select({
        day: dayExpr,
        value: sql<number>`count(*)::int`,
      })
      .from(videos)
      .where(whereClause)
      .groupBy(dayExpr)
      .orderBy(asc(dayExpr));
    return {
      metric: q.metric,
      points: rows.map((r) => ({
        date: r.day,
        value: Number(r.value),
      })),
    };
  }

  if (q.metric === "views") {
    const rows = await db
      .select({
        day: dayExpr,
        value: sql<number>`coalesce(sum(${videos.viewCount}), 0)::bigint`,
      })
      .from(videos)
      .where(whereClause)
      .groupBy(dayExpr)
      .orderBy(asc(dayExpr));
    return {
      metric: q.metric,
      points: rows.map((r) => ({
        date: r.day,
        value: Number(r.value),
      })),
    };
  }

  const rows = await db
    .select({
      day: dayExpr,
      value: sql<number>`avg(${analysisResults.sentimentScore})::float8`,
    })
    .from(videos)
    .innerJoin(analysisResults, eq(videos.id, analysisResults.videoId))
    .where(whereClause)
    .groupBy(dayExpr)
    .orderBy(asc(dayExpr));

  return {
    metric: q.metric,
    points: rows.map((r) => ({
      date: r.day,
      value: r.value === null ? 0 : Number(r.value),
    })),
  };
}

export async function topKeywords(q: {
  from?: string;
  to?: string;
  keyword?: string;
  limit?: number;
}) {
  const db = await getDb();
  const conditions = [];
  if (q.from) conditions.push(gte(videos.publishedAt, q.from));
  if (q.to) conditions.push(lte(videos.publishedAt, q.to));
  const keywordCond = keywordCondition(q.keyword);
  if (keywordCond) conditions.push(keywordCond);
  const whereClause =
    conditions.length > 0 ? and(...conditions) : undefined;
  const lim = Math.min(50, Math.max(1, q.limit ?? 10));

  const rows = await db
    .select({ keywords: analysisResults.keywords })
    .from(analysisResults)
    .innerJoin(videos, eq(videos.id, analysisResults.videoId))
    .where(whereClause);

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

export async function insightsSummary(q: {
  from?: string;
  to?: string;
  keyword?: string;
}) {
  const db = await getDb();
  const conditions = [];
  if (q.from) conditions.push(gte(videos.publishedAt, q.from));
  if (q.to) conditions.push(lte(videos.publishedAt, q.to));
  const keywordCond = keywordCondition(q.keyword);
  if (keywordCond) conditions.push(keywordCond);
  const whereClause =
    conditions.length > 0 ? and(...conditions) : undefined;

  const [mentionsRow] = await db
    .select({ n: count() })
    .from(videos)
    .where(whereClause);

  const [viewsRow] = await db
    .select({
      s: sql<number>`coalesce(sum(${videos.viewCount}), 0)::bigint`,
    })
    .from(videos)
    .where(whereClause);

  const [sentRow] = await db
    .select({
      a: sql<number>`avg(${analysisResults.sentimentScore})::float8`,
    })
    .from(videos)
    .innerJoin(analysisResults, eq(videos.id, analysisResults.videoId))
    .where(whereClause);

  return {
    totalMentions: Number(mentionsRow?.n ?? 0),
    totalViews: Number(viewsRow?.s ?? 0),
    avgSentiment:
      sentRow?.a === null || sentRow?.a === undefined
        ? 0
        : Number(sentRow.a),
  };
}
