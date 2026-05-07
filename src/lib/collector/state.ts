import { createHash } from "node:crypto";
import { eq } from "drizzle-orm";
import { appSettings, getDb } from "@/lib/db";

/** Stable short key per search query string (incremental collect window is separate per query). */
export function watermarkKeyForSearchQuery(searchQuery: string): string {
  const normalized = searchQuery.trim().replace(/\s+/g, " ").toLowerCase();
  const h = createHash("sha256").update(normalized).digest("hex").slice(0, 32);
  return `incremental_watermark:h:${h}`;
}

export async function getWatermarkIsoForQuery(
  searchQuery: string,
): Promise<string | undefined> {
  const db = await getDb();
  const key = watermarkKeyForSearchQuery(searchQuery);
  const rows = await db
    .select({ value: appSettings.value })
    .from(appSettings)
    .where(eq(appSettings.key, key))
    .limit(1);
  return rows[0]?.value;
}

export async function setWatermarkIsoForQuery(
  iso: string,
  searchQuery: string,
): Promise<void> {
  const db = await getDb();
  const key = watermarkKeyForSearchQuery(searchQuery);
  await db
    .insert(appSettings)
    .values({ key, value: iso })
    .onConflictDoUpdate({
      target: appSettings.key,
      set: { value: iso },
    });
}

/** First run for a query: videos published after this (default 7 days ago). */
export function defaultPublishedAfter(): string {
  const d = new Date();
  d.setDate(d.getDate() - 7);
  return d.toISOString();
}
