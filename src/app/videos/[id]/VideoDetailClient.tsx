"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

type Detail = {
  video: {
    id: number;
    youtubeVideoId: string;
    title: string;
    description: string | null;
    channelTitle: string | null;
    publishedAt: string;
    viewCount: number | null;
    thumbnailUrl: string | null;
  };
  analysis: {
    keywords: string[] | null;
    sentimentLabel: string;
    sentimentScore: number;
    summaryText: string | null;
    topicTags: string[] | null;
  } | null;
};

export function VideoDetailClient({ id }: { id: string }) {
  const [row, setRow] = useState<Detail | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    setErr(null);
    try {
      const r = await fetch(`/api/videos/${encodeURIComponent(id)}`);
      if (!r.ok) {
        setErr(r.status === 404 ? "찾을 수 없습니다." : "오류");
        return;
      }
      setRow((await r.json()) as Detail);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "failed");
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  if (err) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <p className="text-red-400">{err}</p>
        <Link href="/videos" className="mt-4 inline-block text-blue-400">
          ← 목록
        </Link>
      </div>
    );
  }

  if (!row) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 text-zinc-500">
        불러오는 중…
      </div>
    );
  }

  const v = row.video;
  const a = row.analysis;
  const yt = `https://www.youtube.com/watch?v=${v.youtubeVideoId}`;

  return (
    <article className="mx-auto max-w-3xl space-y-6 px-4 py-8">
      <Link href="/videos" className="text-sm text-blue-400 hover:underline">
        ← 영상 목록
      </Link>

      <div className="aspect-video overflow-hidden rounded-xl border border-zinc-800 bg-black">
        <iframe
          title={v.title}
          src={`https://www.youtube.com/embed/${encodeURIComponent(v.youtubeVideoId)}`}
          className="h-full w-full"
          loading="lazy"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
        />
      </div>

      <h1 className="text-2xl font-semibold text-white">{v.title}</h1>
      <p className="text-sm text-zinc-500">
        {v.channelTitle ?? "—"} ·{" "}
        {new Date(v.publishedAt).toLocaleString("ko-KR")} · 조회{" "}
        {v.viewCount != null ? v.viewCount.toLocaleString() : "—"}
      </p>

      <a
        href={yt}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-500"
      >
        YouTube에서 보기
      </a>

      {a && (
        <section className="space-y-4 rounded-xl border border-zinc-800 bg-zinc-900/50 p-4">
          <h2 className="text-sm font-medium text-zinc-300">분석 요약</h2>
          <p className="text-sm leading-relaxed text-zinc-300">
            {a.summaryText ?? "—"}
          </p>
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="rounded bg-zinc-800 px-2 py-1 text-zinc-300">
              감성: {a.sentimentLabel} ({a.sentimentScore.toFixed(2)})
            </span>
            {(a.topicTags ?? []).map((t) => (
              <span
                key={t}
                className="rounded bg-indigo-500/20 px-2 py-1 text-indigo-300"
              >
                {t}
              </span>
            ))}
          </div>
          <div>
            <p className="mb-2 text-xs font-medium text-zinc-500">키워드</p>
            <div className="flex flex-wrap gap-1.5">
              {(a.keywords ?? []).map((k) => (
                <span
                  key={k}
                  className="rounded-full bg-zinc-800 px-2 py-0.5 text-xs text-zinc-300"
                >
                  {k}
                </span>
              ))}
            </div>
          </div>
        </section>
      )}

      {v.description && (
        <section>
          <h2 className="mb-2 text-sm font-medium text-zinc-400">설명</h2>
          <p className="whitespace-pre-wrap text-sm text-zinc-500">
            {v.description}
          </p>
        </section>
      )}
    </article>
  );
}
