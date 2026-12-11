"use client";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useT } from "./I18n";
import { LanguagePicker } from "./LanguagePicker";
import { ThemeSwitch } from "./ThemeSwitch";

export function Header() {
  const router = useRouter();
  const params = useSearchParams();
  const path = usePathname();
  const [q, setQ] = useState(params.get("q") ?? "");
  const [scrolled, setScrolled] = useState(false);
  const t = useT();
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 12);
    on();
    addEventListener("scroll", on, { passive: true });
    return () => removeEventListener("scroll", on);
  }, []);
  if (path.startsWith("/admin")) return null;
  return (
    <header className={`sticky top-0 z-40 transition-[background-color,box-shadow] duration-300 ${scrolled ? "bg-[var(--bg-2)] shadow-[0_1px_0_var(--line)]" : "bg-transparent"}`}>
      <div className="mx-auto flex h-16 max-w-[1440px] items-center gap-3 px-4">
        <Link href="/" className="group flex shrink-0 items-baseline gap-3">
          <span className="sr-only">Khabar</span>
          {/* sandhi-viched masthead: kha + aa + bar */}
          <span aria-hidden className="display flex items-baseline text-[30px] leading-none md:text-[32px]">
            <span>Kha</span>
            <span className="mx-[.18em] text-[.55em] text-accent/80 transition-transform duration-500 group-hover:-translate-y-0.5">·</span>
            <em className="kw">aa</em>
            <span className="mx-[.18em] text-[.55em] text-accent/80 transition-transform duration-500 group-hover:-translate-y-0.5">·</span>
            <span>bar</span>
          </span>
          <span aria-hidden className="hidden flex-col leading-tight xl:flex">
            <span lang="hi" className="text-[13px] text-fg/80">ख़बर <span className="text-muted">· news</span></span>
            <span className="font-mono text-[9px] uppercase tracking-[.2em] text-muted">{t("tagline")}</span>
          </span>
        </Link>
        <form role="search" className="ms-auto flex flex-1 justify-end" onSubmit={(e) => { e.preventDefault(); router.push(q.trim() ? `/?q=${encodeURIComponent(q.trim())}` : "/"); }}>
          <div className="relative w-full max-w-xs">
            <label htmlFor="site-search" className="sr-only">{t("search")}</label>
            <svg aria-hidden viewBox="0 0 20 20" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 fill-muted"><path d="M8.5 3a5.5 5.5 0 014.38 8.82l3.65 3.65a.75.75 0 11-1.06 1.06l-3.65-3.65A5.5 5.5 0 118.5 3zm0 1.5a4 4 0 100 8 4 4 0 000-8z" /></svg>
            <input id="site-search" type="search" autoComplete="off" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("search")}
              className="h-10 w-full rounded-full bg-[var(--s2)] pl-10 pr-3 text-sm outline-none transition placeholder:text-muted focus:bg-[var(--s3)] focus:ring-2 focus:ring-accent/50" />
          </div>
        </form>
        <ThemeSwitch className="hidden md:flex" />
        <ThemeSwitch compact className="grid md:hidden" />
        <LanguagePicker className="hidden md:inline-flex" />
        <LanguagePicker compact className="inline-flex md:hidden" />
        <Link href="/ask" className="group morph state inline-flex h-10 shrink-0 items-center gap-1.5 bg-accent px-4 text-sm font-semibold text-[var(--on-accent)] [--r:16px]">
          <span aria-hidden className="transition group-hover:rotate-90">✦</span> {t("ask")}
        </Link>
      </div>
    </header>
  );
}
