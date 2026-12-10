"use client";
import Link from "next/link";
import { useState } from "react";
import type { StoryCard as S } from "@/lib/queries";
import { timeAgo, truncate } from "@/lib/text";
import { CoverageBar, SourceStack, VerifyPill, XBadge } from "./Badges";
import { getProfile, saveProfile, track } from "@/lib/client";

export function StoryCard({ s, variant = "row", pos, tab, onHide }: { s: S; variant?: "lead" | "row" | "compact"; pos: number; tab: string; onHide?: (id: number) => void }) {
  const [menu, setMenu] = useState(false);
  const tldr = s.summary?.tldr || s.snippet || "";
  const totalSources = s.sources.length;
  const open = () => track({ type: "story_open", cluster_id: s.id, value: pos, meta: { tab, category: s.category } });

  const hide = (kind: "less" | "mute" | "hide") => {
    const p = getProfile();
    if (kind === "hide") p.hidden = [...p.hidden.slice(-300), s.id];
    if (kind === "less") { p.less[s.category] = (p.less[s.category] || 0) + 1; p.hidden = [...p.hidden.slice(-300), s.id]; }
    if (kind === "mute") { const src = s.sources[0]?.name; if (src) p.muted = [...new Set([...p.muted, src])]; }
    saveProfile(p);
    track({ type: `feedback_${kind}`, cluster_id: s.id, target: kind === "mute" ? s.sources[0]?.name : s.category }, true);
    setMenu(false);
    onHide?.(s.id);
  };

  const meta = (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
      <VerifyPill c={s} />
      <SourceStack sources={s.sources} total={totalSources} />
      <XBadge n={s.x_count} />
      <span className="text-xs text-muted" suppressHydrationWarning>{timeAgo(s.last_updated)}</span>
    </div>
  );

  const menuBtn = onHide && (
    <div className="relative">
      <button aria-label="Story options" onClick={(e) => { e.preventDefault(); setMenu((m) => !m); }}
        className="rounded-full p-1.5 text-muted transition hover:bg-line hover:text-fg">
        <svg viewBox="0 0 20 20" className="h-4 w-4 fill-current"><circle cx="4" cy="10" r="1.6" /><circle cx="10" cy="10" r="1.6" /><circle cx="16" cy="10" r="1.6" /></svg>
      </button>
      {menu && (
        <div className="rise absolute right-0 z-20 mt-1 w-56 overflow-hidden rounded-xl border border-line bg-card text-sm shadow-xl" onMouseLeave={() => setMenu(false)}>
          <button className="block w-full px-3 py-2 text-left hover:bg-line" onClick={() => hide("less")}>Show less {s.category}</button>
          {s.sources[0] && <button className="block w-full px-3 py-2 text-left hover:bg-line" onClick={() => hide("mute")}>Mute {s.sources[0].name}</button>}
          <button className="block w-full px-3 py-2 text-left hover:bg-line" onClick={() => hide("hide")}>Hide this story</button>
        </div>
      )}
    </div>
  );

  if (variant === "lead") {
    return (
      <article className="rise card-hover group relative overflow-hidden rounded-3xl border border-line bg-card">
        <Link href={`/story/${s.id}`} onClick={open} className="grid md:grid-cols-5">
          {s.image && (
            <div className="relative aspect-[16/9] overflow-hidden md:col-span-3 md:aspect-auto md:min-h-[300px]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={s.image} alt="" referrerPolicy="no-referrer" className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-[1.02]" />
            </div>
          )}
          <div className={`flex flex-col gap-3 p-5 md:p-7 ${s.image ? "md:col-span-2" : "md:col-span-5"}`}>
            <span className="text-xs font-semibold uppercase tracking-wider text-accent">{s.category}{s.location ? ` · ${s.location}` : ""}</span>
            <h2 className="font-serif text-2xl font-semibold leading-tight md:text-[28px]">{s.headline}</h2>
            <p className="text-[15px] leading-relaxed text-muted">{truncate(tldr, 260)}</p>
            <CoverageBar c={s} className="mt-auto" />
            {meta}
          </div>
        </Link>
        <div className="absolute right-3 top-3">{menuBtn}</div>
      </article>
    );
  }

  if (variant === "compact") {
    return (
      <Link href={`/story/${s.id}`} onClick={open} className="group block py-3">
        <h3 className="text-[15px] font-medium leading-snug group-hover:text-accent">{s.headline}</h3>
        <div className="mt-1.5 flex items-center gap-2"><VerifyPill c={s} /><span className="text-xs text-muted" suppressHydrationWarning>{timeAgo(s.last_updated)}</span></div>
      </Link>
    );
  }

  return (
    <article className="rise card-hover group relative rounded-2xl border border-line bg-card" style={{ animationDelay: `${Math.min(pos, 10) * 25}ms` }}>
      <Link href={`/story/${s.id}`} onClick={open} className="flex gap-4 p-4 md:p-5">
        <div className="min-w-0 flex-1 space-y-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-accent">{s.category}{s.location ? ` · ${s.location}` : ""}</span>
          <h3 className="pr-6 text-[17px] font-semibold leading-snug">{s.headline}</h3>
          {tldr && <p className="line-clamp-2 text-sm leading-relaxed text-muted">{tldr}</p>}
          <div className="pt-1">{meta}</div>
        </div>
        {s.image && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={s.image} alt="" loading="lazy" referrerPolicy="no-referrer" className="hidden h-24 w-32 shrink-0 rounded-xl object-cover sm:block" />
        )}
      </Link>
      <div className="absolute right-2 top-2">{menuBtn}</div>
    </article>
  );
}
