import { Suspense } from "react";
import { DashboardClient } from "./DashboardClient";

export default function DashboardPage() {
  return (
    <Suspense fallback={<div className="p-4 text-zinc-400">로딩…</div>}>
      <DashboardClient />
    </Suspense>
  );
}
