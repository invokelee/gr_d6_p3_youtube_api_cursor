import type { NextRequest } from "next/server";

/**
 * If `COLLECT_SECRET` and/or `CRON_SECRET` is set, require matching
 * `Authorization: Bearer <secret>`. Vercel Cron sends `CRON_SECRET` automatically.
 * If neither is set, only allow in non-production (local dev).
 */
export function isCollectAuthorized(request: NextRequest): boolean {
  const header = request.headers.get("authorization");
  const secrets = [process.env.COLLECT_SECRET, process.env.CRON_SECRET].filter(
    (s): s is string => Boolean(s),
  );
  if (secrets.length > 0) {
    return secrets.some((s) => header === `Bearer ${s}`);
  }
  return process.env.NODE_ENV !== "production";
}
