"use client";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

export function Header() {
  const router = useRouter();
  const params = useSearchParams();
  const path = usePathname();
  const [q, setQ] = useState(params.get("q") ?? "");
  if (path.startsWith("/admin")) return null;
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-bg/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4">
        <Link href="/" className="flex items-baseline gap-1.5">
          <span className="font-serif text-2xl font-bold tracking-tight">Khabar</span>
          <span className="h-2 w-2 rounded-full bg-accent" />
        </Link>
        <span className="hidden text-xs text-muted md:inline">News, deduplicated. Every claim linked.</span>
        <form className="ml-auto flex flex-1 justify-end" onSubmit={(e) => { e.preventDefault(); router.push(q.trim() ? `/?q=${encodeURIComponent(q.trim())}` : "/"); }}>
          <div className="relative w-full max-w-xs">
            <svg viewBox="0 0 20 20" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 fill-muted"><path d="M8.5 3a5.5 5.5 0 014.38 8.82l3.65 3.65a.75.75 0 11-1.06 1.06l-3.65-3.65A5.5 5.5 0 118.5 3zm0 1.5a4 4 0 100 8 4 4 0 000-8z" /></svg>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search stories"
              className="h-10 w-full rounded-full border border-line bg-card pl-9 pr-3 text-sm outline-none transition focus:border-accent focus:ring-4 focus:ring-accent/10" />
          </div>
        </form>
        <Link href="/ask" className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-fg px-4 text-sm font-medium text-bg transition hover:opacity-90">
          <span aria-hidden>✦</span> Ask
        </Link>
      </div>
    </header>
  );
}
