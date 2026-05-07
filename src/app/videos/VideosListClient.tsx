"use client";

import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

type Row = {
  id: number;
  youtubeVideoId: string;
  title: string;
  channelTitle: string | null;
  publishedAt: string;
  viewCount: number | null;
  thumbnailUrl: string | null;
  sentimentLabel: string | null;
};

type ListResponse = {
  data: Row[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

function sentimentBadge(label: string | null) {
  if (!label) return "—";
  const map: Record<string, string> = {
    positive: "긍정",
    neutral: "중립",
    negative: "부정",
  };
  const cls =
    label === "positive"
      ? "bg-emerald-500/20 text-emerald-400"
      : label === "negative"
        ? "bg-red-500/20 text-red-400"
        : "bg-zinc-600/40 text-zinc-300";
  return (
    <span className={`rounded px-2 py-0.5 text-xs ${cls}`}>
      {map[label] ?? label}
    </span>
  );
}

export function VideosListClient() {
  const searchParams = useSearchParams();
  const initialKeyword = searchParams.get("q") ?? "";
  const [keywordDraft, setKeywordDraft] = useState(initialKeyword);
  const [keyword, setKeyword] = useState(initialKeyword);
  const [page, setPage] = useState(1);
  const [data, setData] = useState<ListResponse | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    const next = searchParams.get("q") ?? "";
    setKeywordDraft(next);
    setKeyword(next);
    setPage(1);
  }, [searchParams]);

  const load = useCallback(async () => {
    setErr(null);
    const params = new URLSearchParams();
    params.set("page", String(page));
    params.set("limit", "12");
    params.set("sort", "published_at");
    params.set("order", "desc");
    if (keyword.trim()) params.set("keyword", keyword.trim());
    try {
      const r = await fetch(`/api/videos?${params}`);
      const j = (await r.json()) as ListResponse;
      setData(j);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "failed");
    }
  }, [page, keyword]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      <h1 className="text-2xl font-semibold text-white">영상 목록</h1>

      <div className="flex flex-wrap gap-3">
        <input
          type="search"
          placeholder="제목·설명 검색"
          value={keywordDraft}
          onChange={(e) => setKeywordDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              setKeyword(keywordDraft.trim());
              setPage(1);
            }
          }}
          className="min-w-[200px] flex-1 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-white placeholder:text-zinc-500"
        />
        <button
          type="button"
          onClick={() => {
            setKeyword(keywordDraft.trim());
            setPage(1);
          }}
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-500"
        >
          검색
        </button>
      </div>

      {err && <p className="text-sm text-red-400">{err}</p>}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {(data?.data ?? []).map((v) => (
          <Link
            key={v.id}
            href={`/videos/${v.id}`}
            className="group overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/40 transition hover:border-zinc-600"
          >
            <div className="relative aspect-video bg-zinc-800">
              {v.thumbnailUrl ? (
                <Image
                  src={v.thumbnailUrl}
                  alt=""
                  fill
                  className="object-cover"
                  sizes="(max-width: 768px) 100vw, 33vw"
                />
              ) : (
                <div className="flex h-full items-center justify-center text-zinc-600">
                  no thumb
                </div>
              )}
            </div>
            <div className="space-y-2 p-3">
              <p className="line-clamp-2 text-sm font-medium text-white group-hover:text-blue-400">
                {v.title}
              </p>
              <p className="text-xs text-zinc-500">
                {v.channelTitle ?? "—"} ·{" "}
                {new Date(v.publishedAt).toLocaleDateString("ko-KR")} · 조회{" "}
                {v.viewCount != null ? v.viewCount.toLocaleString() : "—"}
              </p>
              <div>{sentimentBadge(v.sentimentLabel)}</div>
            </div>
          </Link>
        ))}
      </div>

      {data && data.totalPages > 1 && (
        <div className="flex justify-center gap-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="rounded-lg border border-zinc-700 px-3 py-1.5 text-sm text-zinc-300 disabled:opacity-40"
          >
            이전
          </button>
          <span className="px-2 py-1.5 text-sm text-zinc-400">
            {page} / {data.totalPages}
          </span>
          <button
            type="button"
            disabled={page >= data.totalPages}
            onClick={() =>
              setPage((p) => Math.min(data.totalPages, p + 1))
            }
            className="rounded-lg border border-zinc-700 px-3 py-1.5 text-sm text-zinc-300 disabled:opacity-40"
          >
            다음
          </button>
        </div>
      )}
    </div>
  );
}
