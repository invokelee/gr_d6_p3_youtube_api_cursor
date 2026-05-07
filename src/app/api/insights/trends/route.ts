import { NextResponse } from "next/server";
import type { TrendMetric } from "@/lib/api/video-queries";
import { insightsTrends } from "@/lib/api/video-queries";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const from = searchParams.get("from") ?? undefined;
  const to = searchParams.get("to") ?? undefined;
  const keyword = searchParams.get("keyword") ?? undefined;
  const metricRaw = searchParams.get("metric") ?? "mentions";
  const metric: TrendMetric =
    metricRaw === "sentiment" || metricRaw === "views"
      ? metricRaw
      : "mentions";

  const result = await insightsTrends({ from, to, keyword, metric });
  return NextResponse.json(result);
}
