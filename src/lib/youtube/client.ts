import type {
  YouTubeSearchResponse,
  YouTubeVideosResponse,
} from "./types";

const YT_BASE = "https://www.googleapis.com/youtube/v3";

let quotaSessionApprox = 0;

function logQuota(operation: string, units = 1) {
  if (process.env.YOUTUBE_QUOTA_LOG !== "1") return;
  quotaSessionApprox += units;
  console.info(
    `[youtube-api] ${operation} (approx cumulative quota units this process: ${quotaSessionApprox})`,
  );
}

function getApiKey(): string {
  const key = process.env.YOUTUBE_API_KEY;
  if (!key) {
    throw new Error("YOUTUBE_API_KEY is not set");
  }
  return key;
}

async function sleep(ms: number) {
  await new Promise((r) => setTimeout(r, ms));
}

export async function fetchWithBackoff<T>(
  url: string,
  maxAttempts = 5,
): Promise<T> {
  let delay = 1000;
  let lastErr: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const res = await fetch(url);
      if (res.status === 429 || res.status >= 500) {
        throw new Error(`HTTP ${res.status}`);
      }
      const json = (await res.json()) as T & {
        error?: { message?: string; code?: number };
      };
      if (!res.ok) {
        throw new Error(json.error?.message ?? `HTTP ${res.status}`);
      }
      return json as T;
    } catch (e) {
      lastErr = e;
      if (attempt === maxAttempts) break;
      await sleep(delay);
      delay = Math.min(delay * 2, 30_000);
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error(String(lastErr));
}

export type SearchVideosParams = {
  q: string;
  publishedAfter?: string;
  maxResults?: number;
  pageToken?: string;
};

export async function searchVideos(
  params: SearchVideosParams,
): Promise<YouTubeSearchResponse> {
  logQuota("search.list", 100);
  const key = getApiKey();
  const u = new URL(`${YT_BASE}/search`);
  u.searchParams.set("key", key);
  u.searchParams.set("part", "snippet");
  u.searchParams.set("type", "video");
  u.searchParams.set("q", params.q);
  u.searchParams.set(
    "maxResults",
    String(Math.min(params.maxResults ?? 50, 50)),
  );
  if (params.publishedAfter) {
    u.searchParams.set("publishedAfter", params.publishedAfter);
  }
  if (params.pageToken) {
    u.searchParams.set("pageToken", params.pageToken);
  }
  return fetchWithBackoff<YouTubeSearchResponse>(u.toString());
}

export async function getVideoDetails(
  videoIds: string[],
): Promise<YouTubeVideosResponse> {
  if (videoIds.length === 0) {
    return { items: [] };
  }
  logQuota("videos.list", 1);
  const key = getApiKey();
  const u = new URL(`${YT_BASE}/videos`);
  u.searchParams.set("key", key);
  u.searchParams.set("part", "snippet,statistics,contentDetails");
  u.searchParams.set("id", videoIds.join(","));
  return fetchWithBackoff<YouTubeVideosResponse>(u.toString());
}

export function chunk<T>(arr: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) {
    out.push(arr.slice(i, i + size));
  }
  return out;
}
