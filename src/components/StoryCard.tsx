"use client";
import Link from "next/link";
import { useState } from "react";
import type { StoryCard as S } from "@/lib/queries";
import { timeAgo, truncate } from "@/lib/text";
import { theme, themeVars } from "@/lib/theme";
import { CoverageBar, SourceStack, VerifyPill, XBadge } from "./Badges";
import { Headline, displayHeadline } from "./Headline";
import { Visual } from "./Visual";
import { getProfile, saveProfile, track } from "@/lib/client";

export function StoryCard({ s, variant = "row", pos, tab, onHide }: { s: S; variant?: "lead" | "row" | "compact"; pos: number; tab: string; onHide?: (id: number) => void }) {
  const [menu, setMenu] = useState(false);
  const tldr = s.summary?.tldr || s.snippet || "";
  const totalSources = s.sources.length;
  const th = theme(s.category);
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

  const chip = (
    <span className="font-mono text-[10px] font-semibold uppercase tracking-[.2em]" style={{ color: th.ink }}>
      {s.category}{s.location ? <span className="text-muted"> · {s.location}</span> : null}
    </span>
  );

  const menuBtn = onHide && (
    <div className="relative">
      <button aria-label="Story options" onClick={(e) => { e.preventDefault(); setMenu((m) => !m); }}
        className="glass rounded-full p-1.5 text-fg/70 transition hover:text-fg">
        <svg viewBox="0 0 20 20" className="h-4 w-4 fill-current"><circle cx="4" cy="10" r="1.6" /><circle cx="10" cy="10" r="1.6" /><circle cx="16" cy="10" r="1.6" /></svg>
      </button>
      {menu && (
        <div className="rise glass-strong absolute right-0 z-20 mt-1 w-56 overflow-hidden rounded-2xl text-sm shadow-2xl" onMouseLeave={() => setMenu(false)}>
          <button className="block w-full px-3.5 py-2.5 text-left hover:bg-white/10" onClick={() => hide("less")}>Show less {s.category}</button>
          {s.sources[0] && <button className="block w-full px-3.5 py-2.5 text-left hover:bg-white/10" onClick={() => hide("mute")}>Mute {s.sources[0].name}</button>}
          <button className="block w-full px-3.5 py-2.5 text-left hover:bg-white/10" onClick={() => hide("hide")}>Hide this story</button>
        </div>
      )}
    </div>
  );

  if (variant === "lead") {
    return (
      <article className="rise glow-card glass group relative overflow-hidden rounded-[28px]" style={themeVars(s.category)}>
        <Link href={`/story/${s.id}`} onClick={open} className="grid md:grid-cols-5">
          <Visual src={s.image} id={s.id} category={s.category} word={s.emphasis} className="aspect-[16/9] md:col-span-3 md:aspect-auto md:min-h-[320px]" imgClassName="transition duration-700 group-hover:scale-105" eager />
          <div className="flex flex-col gap-3 p-6 md:col-span-2 md:p-7">
            {chip}
            <h2 className="text-[26px] font-semibold leading-[1.1] tracking-tight md:text-[30px]"><Headline text={displayHeadline(s)} emphasis={s.emphasis} /></h2>
            <p className="text-[15px] leading-relaxed text-fg/70">{truncate(tldr, 240)}</p>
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
      <Link href={`/story/${s.id}`} onClick={open} className="group flex gap-3 py-3" style={themeVars(s.category)}>
        <Visual src={s.image} id={s.id} category={s.category} word={s.emphasis} className="h-14 w-14 shrink-0 rounded-xl" />
        <div className="min-w-0">
          <h3 className="line-clamp-2 text-[14px] font-medium leading-snug transition group-hover:text-cink"><Headline text={displayHeadline(s)} emphasis={s.emphasis} solid /></h3>
          <div className="mt-1.5 flex items-center gap-2"><VerifyPill c={s} /><span className="text-xs text-muted" suppressHydrationWarning>{timeAgo(s.last_updated)}</span></div>
        </div>
      </Link>
    );
  }

  return (
    <article className="reveal glow-card glass group relative overflow-hidden rounded-3xl" style={themeVars(s.category)}>
      <span className="absolute inset-y-0 left-0 w-[3px]" style={{ background: `linear-gradient(${th.a}, ${th.b})` }} />
      <Link href={`/story/${s.id}`} onClick={open} className="flex gap-4 p-4 md:p-5">
        <div className="min-w-0 flex-1 space-y-2">
          {chip}
          <h3 className="pr-8 text-[18px] font-semibold leading-snug tracking-tight"><Headline text={displayHeadline(s)} emphasis={s.emphasis} /></h3>
          {tldr && <p className="line-clamp-2 text-sm leading-relaxed text-fg/65">{tldr}</p>}
          <div className="pt-1">{meta}</div>
        </div>
        <Visual src={s.image} id={s.id} category={s.category} word={s.emphasis} className="hidden h-28 w-40 shrink-0 rounded-2xl sm:block" imgClassName="transition duration-700 group-hover:scale-110" />
      </Link>
      <div className="absolute right-2 top-2">{menuBtn}</div>
    </article>
  );
}
