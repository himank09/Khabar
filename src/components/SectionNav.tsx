"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { TABS } from "@/lib/tabs";
import { theme } from "@/lib/theme";
import { useT } from "./I18n";

const hrefFor = (t: string) => (t === "Top" ? "/" : `/?tab=${encodeURIComponent(t)}`);

/** Vertical, sticky section list on desktop; a single labelled dropdown on phones. Nothing is cut off. */
export function SectionNav({ active }: { active: string }) {
  const router = useRouter();
  const t = useT();
  return (
    <>
      <nav aria-label={t("sections")} className="hidden lg:block">
        <p className="mb-3 px-3 font-mono text-[10px] uppercase tracking-[.22em] text-muted">{t("sections")}</p>
        <ul className="space-y-0.5">
          {TABS.map((tab) => {
            const on = active === tab;
            return (
              <li key={tab}>
                <Link href={hrefFor(tab)} scroll={false} aria-current={on ? "page" : undefined}
                  className={`group flex items-center gap-3 rounded-xl px-3 py-2 text-[15px] transition ${on ? "bg-accent/10 text-fg" : "text-muted hover:bg-white/5 hover:text-fg"}`}>
                  <span aria-hidden className={`grid h-6 w-6 place-items-center rounded-lg text-[12px] ${on ? "bg-accent text-[#0c0b0a]" : "bg-white/5 text-fg/60 group-hover:text-fg"}`}>
                    {tab === "For you" ? "✦" : tab === "Near you" ? "◎" : theme(tab).glyph}
                  </span>
                  <span className={on ? "font-semibold" : ""}>{t(`tab.${tab}`)}</span>
                  {on && <span aria-hidden className="ml-auto h-1.5 w-1.5 rounded-full bg-accent" />}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <div className="lg:hidden">
        <label htmlFor="section-select" className="sr-only">{t("sections")}</label>
        <div className="relative">
          <select id="section-select" value={TABS.includes(active) ? active : "Top"} onChange={(e) => router.push(hrefFor(e.target.value), { scroll: false })}
            className="glass h-12 w-full appearance-none rounded-2xl px-4 pr-10 text-base font-medium text-fg outline-none">
            {TABS.map((tab) => <option key={tab} value={tab} className="bg-[#171512]">{t(`tab.${tab}`)}</option>)}
          </select>
          <span aria-hidden className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-muted">▾</span>
        </div>
      </div>
    </>
  );
}
