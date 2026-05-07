import type { NextRequest } from "next/server";

/**
 * If `COLLECT_SECRET` is set, require `Authorization: Bearer <secret>`.
 * If unset, only allow in non-production (local dev).
 */
export function isCollectAuthorized(request: NextRequest): boolean {
  const secret = process.env.COLLECT_SECRET;
  if (secret) {
    const header = request.headers.get("authorization");
    return header === `Bearer ${secret}`;
  }
  return process.env.NODE_ENV !== "production";
}
