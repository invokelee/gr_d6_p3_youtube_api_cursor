CREATE TABLE "analysis_results" (
	"id" serial PRIMARY KEY NOT NULL,
	"video_id" integer NOT NULL,
	"language" text DEFAULT 'ko' NOT NULL,
	"keywords" jsonb,
	"sentiment_label" text NOT NULL,
	"sentiment_score" real NOT NULL,
	"summary_text" text,
	"topic_tags" jsonb,
	"analyzed_at" text NOT NULL,
	CONSTRAINT "analysis_results_video_id_unique" UNIQUE("video_id")
);
--> statement-breakpoint
CREATE TABLE "app_settings" (
	"key" text PRIMARY KEY NOT NULL,
	"value" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "collection_jobs" (
	"id" serial PRIMARY KEY NOT NULL,
	"started_at" text NOT NULL,
	"ended_at" text,
	"status" text NOT NULL,
	"fetched_count" integer DEFAULT 0 NOT NULL,
	"error_message" text
);
--> statement-breakpoint
CREATE TABLE "videos" (
	"id" serial PRIMARY KEY NOT NULL,
	"youtube_video_id" text NOT NULL,
	"title" text NOT NULL,
	"description" text,
	"channel_id" text,
	"channel_title" text,
	"published_at" text NOT NULL,
	"view_count" integer,
	"like_count" integer,
	"comment_count" integer,
	"thumbnail_url" text,
	"collected_at" text NOT NULL,
	"updated_at" text NOT NULL,
	CONSTRAINT "videos_youtube_video_id_unique" UNIQUE("youtube_video_id")
);
--> statement-breakpoint
ALTER TABLE "analysis_results" ADD CONSTRAINT "analysis_results_video_id_videos_id_fk" FOREIGN KEY ("video_id") REFERENCES "public"."videos"("id") ON DELETE cascade ON UPDATE no action;