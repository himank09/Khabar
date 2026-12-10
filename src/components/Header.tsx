"use client";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

export function Header() {
  const router = useRouter();
  const params = useSearchParams();
  const path = usePathname();
  const [q, setQ] = useState(params.get("q") ?? "");
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 12);
    on();
    addEventListener("scroll", on, { passive: true });
    return () => removeEventListener("scroll", on);
  }, []);
  if (path.startsWith("/admin")) return null;
  return (
    <header className={`sticky top-0 z-40 transition-all duration-500 ${scrolled ? "glass-strong border-x-0 border-t-0" : "border-b border-transparent"}`}>
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4">
        <Link href="/" className="group flex items-baseline gap-1">
          <span className="display text-[30px] leading-none">Kha<em className="kw">bar</em></span>
          <span className="h-2 w-2 rounded-full bg-accent shadow-[0_0_12px_var(--accent)] transition group-hover:scale-150" />
        </Link>
        <span className="hidden font-mono text-[10px] uppercase tracking-[.22em] text-muted md:inline">News, deduplicated · every claim linked</span>
        <form className="ml-auto flex flex-1 justify-end" onSubmit={(e) => { e.preventDefault(); router.push(q.trim() ? `/?q=${encodeURIComponent(q.trim())}` : "/"); }}>
          <div className="relative w-full max-w-xs">
            <svg viewBox="0 0 20 20" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 fill-muted"><path d="M8.5 3a5.5 5.5 0 014.38 8.82l3.65 3.65a.75.75 0 11-1.06 1.06l-3.65-3.65A5.5 5.5 0 118.5 3zm0 1.5a4 4 0 100 8 4 4 0 000-8z" /></svg>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search stories, people, places"
              className="h-10 w-full rounded-full border border-line bg-white/5 pl-10 pr-3 text-sm outline-none backdrop-blur transition placeholder:text-muted focus:border-accent/60 focus:bg-white/10 focus:ring-4 focus:ring-accent/10" />
          </div>
        </form>
        <Link href="/ask" className="group inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-accent px-4 text-sm font-semibold text-[#07060c] shadow-[0_0_24px_-6px_var(--accent)] transition hover:shadow-[0_0_34px_-4px_var(--accent)]">
          <span aria-hidden className="transition group-hover:rotate-90">✦</span> Ask
        </Link>
      </div>
    </header>
  );
}
