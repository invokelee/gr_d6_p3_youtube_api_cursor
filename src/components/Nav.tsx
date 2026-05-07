import Link from "next/link";

export function Nav() {
  return (
    <header className="border-b border-zinc-800 bg-zinc-950/80 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center gap-6 px-4 py-3">
        <Link href="/" className="font-semibold tracking-tight text-white">
          Diamond Insight AI
        </Link>
        <nav className="flex gap-4 text-sm text-zinc-400">
          <Link className="hover:text-white" href="/dashboard">
            대시보드
          </Link>
          <Link className="hover:text-white" href="/videos">
            영상 목록
          </Link>
        </nav>
      </div>
    </header>
  );
}
