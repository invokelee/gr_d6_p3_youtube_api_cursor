import {
  integer,
  real,
  sqliteTable,
  text,
} from "drizzle-orm/sqlite-core";

export const videos = sqliteTable("videos", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  youtubeVideoId: text("youtube_video_id").notNull().unique(),
  title: text("title").notNull(),
  description: text("description"),
  channelId: text("channel_id"),
  channelTitle: text("channel_title"),
  publishedAt: text("published_at").notNull(),
  viewCount: integer("view_count"),
  likeCount: integer("like_count"),
  commentCount: integer("comment_count"),
  thumbnailUrl: text("thumbnail_url"),
  collectedAt: text("collected_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const collectionJobs = sqliteTable("collection_jobs", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  startedAt: text("started_at").notNull(),
  endedAt: text("ended_at"),
  status: text("status", {
    enum: ["success", "failed", "partial"],
  }).notNull(),
  fetchedCount: integer("fetched_count").notNull().default(0),
  errorMessage: text("error_message"),
});

export const appSettings = sqliteTable("app_settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

export const analysisResults = sqliteTable("analysis_results", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  videoId: integer("video_id")
    .notNull()
    .unique()
    .references(() => videos.id, { onDelete: "cascade" }),
  language: text("language").notNull().default("ko"),
  keywords: text("keywords", { mode: "json" }).$type<string[]>(),
  sentimentLabel: text("sentiment_label", {
    enum: ["positive", "neutral", "negative"],
  }).notNull(),
  sentimentScore: real("sentiment_score").notNull(),
  summaryText: text("summary_text"),
  topicTags: text("topic_tags", { mode: "json" }).$type<string[]>(),
  analyzedAt: text("analyzed_at").notNull(),
});

export type VideoRow = typeof videos.$inferSelect;
export type CollectionJobRow = typeof collectionJobs.$inferSelect;
export type AnalysisResultRow = typeof analysisResults.$inferSelect;
