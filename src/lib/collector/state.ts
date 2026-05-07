import { eq } from "drizzle-orm";
import { appSettings, getDb } from "@/lib/db";

const WATERMARK_KEY = "incremental_watermark";

export function getWatermarkIso(): string | undefined {
  const db = getDb();
  const row = db
    .select({ value: appSettings.value })
    .from(appSettings)
    .where(eq(appSettings.key, WATERMARK_KEY))
    .get();
  return row?.value;
}

export function setWatermarkIso(iso: string): void {
  const db = getDb();
  db.insert(appSettings)
    .values({ key: WATERMARK_KEY, value: iso })
    .onConflictDoUpdate({
      target: appSettings.key,
      set: { value: iso },
    })
    .run();
}

/** First run: videos published after this (default 7 days ago). */
export function defaultPublishedAfter(): string {
  const d = new Date();
  d.setDate(d.getDate() - 7);
  return d.toISOString();
}
