import { Suspense } from "react";
import { VideosListClient } from "./VideosListClient";

export default function VideosPage() {
  return (
    <Suspense fallback={<div className="p-4 text-zinc-400">로딩…</div>}>
      <VideosListClient />
    </Suspense>
  );
}
