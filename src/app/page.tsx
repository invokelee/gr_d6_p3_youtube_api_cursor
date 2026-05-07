 "use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

export default function Home() {
  const router = useRouter();
  const [query, setQuery] = useState("");

  const goSearch = () => {
    const q = query.trim();
    if (!q) {
      router.push("/dashboard");
      return;
    }
    router.push(`/dashboard?q=${encodeURIComponent(q)}`);
  };

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-8 px-4 py-20">
      <div>
        <p className="text-sm font-medium text-blue-400">
          AI 뉴스 분석 플랫폼 · YouTube Data API v3
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-white">
          Diamond Insight AI
        </h1>
        <p className="mt-3 text-zinc-400">
          김혜성·다저스 뉴스 트래커를 시작점으로, AI 뉴스 분석 플랫폼, 스포츠
          트렌드 분석 도구, YouTube 기반 RAG 실습, AI 에이전트 데모, 실시간 팬
          반응분석 시스템으로 확장 가능한 구조를 제공합니다.
        </p>
      </div>
      <div className="flex flex-wrap gap-3">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") goSearch();
          }}
          placeholder="스포츠 뉴스 검색어 입력 (예: 김혜성, 다저스, 트레이드)"
          className="min-w-[280px] flex-1 rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500"
        />
        <button
          type="button"
          onClick={goSearch}
          className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-emerald-500"
        >
          스포츠 뉴스 검색
        </button>
        <Link
          href="/dashboard"
          className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-500"
        >
          대시보드 열기
        </Link>
        <Link
          href={query.trim() ? `/videos?q=${encodeURIComponent(query.trim())}` : "/videos"}
          className="rounded-xl border border-zinc-700 px-5 py-2.5 text-sm font-medium text-zinc-200 hover:bg-zinc-900"
        >
          영상 목록
        </Link>
      </div>
      <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-4 text-sm text-zinc-500">
        <p className="font-medium text-zinc-400">로컬 수집</p>
        <code className="mt-2 block text-xs text-zinc-400">
          npm run collect
        </code>
        <p className="mt-2">
          또는{" "}
          <code className="text-zinc-400">POST /api/jobs/collect</code> — 프로덕션에서는{" "}
          <code className="text-zinc-400">COLLECT_SECRET</code> 설정 후{" "}
          <code className="text-zinc-400">Authorization: Bearer …</code>
        </p>
      </div>
    </div>
  );
}
