"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

type Preset = "24h" | "7d" | "30d";

function rangeForPreset(p: Preset): { from: string; to: string } {
  const to = new Date();
  const from = new Date();
  if (p === "24h") from.setHours(from.getHours() - 24);
  else if (p === "7d") from.setDate(from.getDate() - 7);
  else from.setDate(from.getDate() - 30);
  return { from: from.toISOString(), to: to.toISOString() };
}

type Summary = {
  totalMentions: number;
  totalViews: number;
  avgSentiment: number;
};

type CollectResponse = {
  jobId: number;
  fetchedCount: number;
  status: "success" | "failed" | "partial";
  errorMessage?: string;
};

export function DashboardClient() {
  const searchParams = useSearchParams();
  const initialKeyword = searchParams.get("q") ?? "";
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const [preset, setPreset] = useState<Preset>("7d");
  const [range, setRange] = useState<{ from: string; to: string } | null>(null);

  useEffect(() => {
    setRange(rangeForPreset(preset));
  }, [preset]);

  const from = range?.from ?? "";
  const to = range?.to ?? "";

  const qs = useMemo(
    () =>
      `from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
    [from, to],
  );

  const [summary, setSummary] = useState<Summary | null>(null);
  const [mentions, setMentions] = useState<{ date: string; value: number }[]>(
    [],
  );
  const [sentiment, setSentiment] = useState<
    { date: string; value: number }[]
  >([]);
  const [keywords, setKeywords] = useState<
    { keyword: string; count: number }[]
  >([]);
  const [err, setErr] = useState<string | null>(null);
  const [collecting, setCollecting] = useState(false);
  const [collectMsg, setCollectMsg] = useState<string | null>(null);
  const [loadingInsights, setLoadingInsights] = useState(false);
  const [queryInput, setQueryInput] = useState(initialKeyword);
  const [activeQuery, setActiveQuery] = useState(initialKeyword);

  const load = useCallback(async (queryOverride?: string) => {
    if (!range) return;
    setLoadingInsights(true);
    setErr(null);
    setSummary(null);
    setMentions([]);
    setSentiment([]);
    setKeywords([]);
    try {
      const effectiveQuery = (queryOverride ?? activeQuery).trim();
      const keywordPart = effectiveQuery
        ? `&keyword=${encodeURIComponent(effectiveQuery)}`
        : "";
      const [s, m, sen, kw] = await Promise.all([
        fetch(`/api/insights/summary?${qs}${keywordPart}`).then((r) => r.json()),
        fetch(`/api/insights/trends?metric=mentions&${qs}${keywordPart}`).then((r) =>
          r.json(),
        ),
        fetch(`/api/insights/trends?metric=sentiment&${qs}${keywordPart}`).then((r) =>
          r.json(),
        ),
        fetch(`/api/insights/keywords?limit=10&${qs}${keywordPart}`).then((r) =>
          r.json(),
        ),
      ]);
      setSummary(s);
      setMentions(m.points ?? []);
      setSentiment(sen.points ?? []);
      setKeywords(kw.keywords ?? []);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "load failed");
    } finally {
      setLoadingInsights(false);
    }
  }, [activeQuery, qs, range]);

  useEffect(() => {
    void load(activeQuery);
  }, [activeQuery, load]);

  const runCollect = useCallback(async (queryOverride?: string) => {
    const q = queryOverride ?? activeQuery.trim();
    setCollecting(true);
    setCollectMsg(null);
    try {
      const r = await fetch("/api/jobs/collect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ q: q || undefined }),
      });
      const j = (await r.json()) as CollectResponse | { error?: string };
      if (!r.ok) {
        const msg = "error" in j ? j.error : "수집 실행 실패";
        setCollectMsg(msg ?? "수집 실행 실패");
        return;
      }
      const result = j as CollectResponse;
      setCollectMsg(
        `수집 완료: ${result.status} (신규/갱신 ${result.fetchedCount}건, job ${result.jobId})`,
      );
      await load(q);
    } catch (e) {
      setCollectMsg(e instanceof Error ? e.message : "수집 실행 실패");
    } finally {
      setCollecting(false);
    }
  }, [activeQuery, load]);

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-8">
      <div>
        <h1 className="text-2xl font-semibold text-white">인사이트</h1>
        <p className="mt-1 text-sm text-zinc-500">
          YouTube 수집 구간: <span className="text-zinc-300">{from}</span> —{" "}
          <span className="text-zinc-300">{to}</span>
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {(
          [
            ["24h", "24h"] as const,
            ["7d", "7일"] as const,
            ["30d", "30일"] as const,
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setPreset(k)}
            className={`rounded-lg px-3 py-1.5 text-sm ${
              preset === k
                ? "bg-blue-600 text-white"
                : "bg-zinc-800 text-zinc-300 hover:bg-zinc-700"
            }`}
          >
            {label}
          </button>
        ))}
        <Link
          href={
            activeQuery.trim()
              ? `/videos?q=${encodeURIComponent(activeQuery.trim())}`
              : "/videos"
          }
          className="rounded-lg bg-zinc-800 px-3 py-1.5 text-sm text-zinc-300 hover:bg-zinc-700"
        >
          영상 목록 보기 →
        </Link>
        <button
          type="button"
          onClick={() => {
            const next = queryInput.trim();
            setActiveQuery(next);
            void runCollect(next);
          }}
          disabled={collecting}
          className="rounded-lg bg-emerald-600 px-3 py-1.5 text-sm text-white hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {collecting ? "검색 중..." : "검색"}
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <input
          type="search"
          value={queryInput}
          onChange={(e) => setQueryInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              const next = queryInput.trim();
              setActiveQuery(next);
              void runCollect(next);
            }
          }}
          placeholder="스포츠 뉴스 검색어 (예: 김혜성 다저스, 트레이드)"
          className="min-w-[280px] flex-1 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500"
        />
        <button
          type="button"
          onClick={() => {
            const next = queryInput.trim();
            setActiveQuery(next);
            void load(next);
          }}
          className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-zinc-200 hover:bg-zinc-800"
        >
          필터 적용
        </button>
      </div>

      <p className="text-xs text-zinc-500">
        현재 검색어:{" "}
        <span className="text-zinc-300">
          {activeQuery.trim() ? activeQuery : "(전체)"}
        </span>
      </p>

      {collectMsg && (
        <p className="text-sm text-emerald-400" role="status">
          {collectMsg}
        </p>
      )}

      {err && (
        <p className="text-sm text-red-400" role="alert">
          {err}
        </p>
      )}

      {loadingInsights && (
        <p className="text-sm text-zinc-400" role="status">
          검색 결과를 불러오는 중...
        </p>
      )}

      {!loadingInsights &&
        summary &&
        activeQuery.trim() &&
        summary.totalMentions === 0 &&
        !err && (
          <div className="rounded-xl border border-amber-900/60 bg-amber-950/30 px-4 py-3 text-sm text-amber-100/90">
            <p className="font-medium text-amber-200">
              현재 구간·검색어에 해당하는 영상이 없습니다.
            </p>
            <p className="mt-2 text-xs text-amber-100/70">
              <span className="text-amber-200">필터 적용</span>은 DB에 있는 영상만
              좁힙니다. YouTube에서 &quot;{activeQuery.trim()}&quot; 데이터를 가져오려면
              초록색 <span className="text-amber-200">검색</span> 버튼(수집)을 누르세요.
              검색어마다 증분 구간이 따로 관리됩니다.
            </p>
          </div>
        )}

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4">
          <p className="text-xs font-medium text-zinc-500">총 언급(영상 수)</p>
          <p className="mt-1 text-2xl font-semibold text-white">
            {summary?.totalMentions ?? "—"}
          </p>
        </div>
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4">
          <p className="text-xs font-medium text-zinc-500">평균 감성 점수</p>
          <p className="mt-1 text-2xl font-semibold text-white">
            {summary
              ? summary.avgSentiment.toFixed(2)
              : "—"}
          </p>
        </div>
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4">
          <p className="text-xs font-medium text-zinc-500">총 조회수</p>
          <p className="mt-1 text-2xl font-semibold text-white">
            {summary?.totalViews != null
              ? summary.totalViews.toLocaleString()
              : "—"}
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-4">
          <h2 className="mb-3 text-sm font-medium text-zinc-300">일별 언급 수</h2>
          <div className="h-64 w-full min-w-0">
            {mounted ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={mentions}>
                  <CartesianGrid stroke="#27272a" />
                  <XAxis dataKey="date" stroke="#a1a1aa" fontSize={11} />
                  <YAxis stroke="#a1a1aa" fontSize={11} width={32} />
                  <Tooltip
                    contentStyle={{
                      background: "#18181b",
                      border: "1px solid #3f3f46",
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="value"
                    stroke="#3b82f6"
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full animate-pulse rounded-lg bg-zinc-800/80" />
            )}
          </div>
        </div>
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-4">
          <h2 className="mb-3 text-sm font-medium text-zinc-300">
            일별 평균 감성
          </h2>
          <div className="h-64 w-full min-w-0">
            {mounted ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={sentiment}>
                  <CartesianGrid stroke="#27272a" />
                  <XAxis dataKey="date" stroke="#a1a1aa" fontSize={11} />
                  <YAxis
                    stroke="#a1a1aa"
                    fontSize={11}
                    width={32}
                    domain={[-1, 1]}
                  />
                  <Tooltip
                    contentStyle={{
                      background: "#18181b",
                      border: "1px solid #3f3f46",
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="value"
                    stroke="#22c55e"
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full animate-pulse rounded-lg bg-zinc-800/80" />
            )}
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-4">
        <h2 className="mb-3 text-sm font-medium text-zinc-300">키워드 Top</h2>
        <div className="h-72 w-full min-w-0">
          {mounted ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={keywords} layout="vertical" margin={{ left: 8 }}>
                <CartesianGrid stroke="#27272a" horizontal />
                <XAxis type="number" stroke="#a1a1aa" fontSize={11} />
                <YAxis
                  type="category"
                  dataKey="keyword"
                  stroke="#a1a1aa"
                  fontSize={11}
                  width={88}
                />
                <Tooltip
                  contentStyle={{
                    background: "#18181b",
                    border: "1px solid #3f3f46",
                  }}
                />
                <Bar dataKey="count" fill="#6366f1" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-full animate-pulse rounded-lg bg-zinc-800/80" />
          )}
        </div>
      </div>
    </div>
  );
}
