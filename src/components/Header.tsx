"use client";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { LANGS } from "@/lib/i18n";
import { setLanguage, useLang, useT } from "./I18n";

export function Header() {
  const router = useRouter();
  const params = useSearchParams();
  const path = usePathname();
  const [q, setQ] = useState(params.get("q") ?? "");
  const [scrolled, setScrolled] = useState(false);
  const t = useT();
  const lang = useLang();
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 12);
    on();
    addEventListener("scroll", on, { passive: true });
    return () => removeEventListener("scroll", on);
  }, []);
  if (path.startsWith("/admin")) return null;
  return (
    <header className={`sticky top-0 z-40 transition-all duration-500 ${scrolled ? "border-b border-line bg-[#0c0b0a]/97 backdrop-blur-xl" : "border-b border-transparent"}`}>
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
            <input id="site-search" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("search")}
              className="h-10 w-full rounded-full border border-line bg-white/5 pl-10 pr-3 text-sm outline-none backdrop-blur transition placeholder:text-muted focus:border-accent/60 focus:bg-white/10 focus:ring-4 focus:ring-accent/10" />
          </div>
        </form>
        <label className="relative hidden md:block">
          <span className="sr-only">{t("language")}</span>
          <span aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted">文</span>
          <select value={lang.code} onChange={(e) => setLanguage(e.target.value)}
            className="h-10 appearance-none rounded-full border border-line bg-white/5 pl-8 pr-3 text-sm text-fg/90 outline-none transition hover:border-accent/50 focus:border-accent/60">
            {LANGS.map((l) => <option key={l.code} value={l.code} lang={l.code} className="bg-[#171512]">{l.native}</option>)}
          </select>
        </label>
        <Link href="/ask" className="group inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-accent px-4 text-sm font-semibold text-[#0c0b0a] shadow-[0_0_24px_-6px_var(--accent)] transition hover:shadow-[0_0_34px_-4px_var(--accent)]">
          <span aria-hidden className="transition group-hover:rotate-90">✦</span> {t("ask")}
        </Link>
      </div>
    </header>
  );
}
