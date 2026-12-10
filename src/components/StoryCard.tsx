"use client";
import Link from "next/link";
import { useState } from "react";
import type { StoryCard as S } from "@/lib/queries";
import { timeAgo, truncate } from "@/lib/text";
import { themeVars } from "@/lib/theme";
import { CoverageBar, SourceStack, TrustBadge, VerifyPill, XBadge, trustEdge, useVerifyLabel } from "./Badges";
import { StoryHeadline, StoryTldr, useStoryTranslation } from "./Translated";
import { displayHeadline } from "./Headline";
import { useT } from "./I18n";
import { morphFrom, speakText } from "./cardKit";
import { verification } from "@/lib/verify";
import { Visual } from "./Visual";
import { getProfile, saveProfile, track } from "@/lib/client";

export function StoryCard({ s, variant = "row", pos, tab, onHide }: { s: S; variant?: "lead" | "row" | "compact"; pos: number; tab: string; onHide?: (id: number) => void }) {
  const [menu, setMenu] = useState(false);
  const t = useT();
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

  const v = verification(s);
  const label = useVerifyLabel()(v);
  const { t: tr } = useStoryTranslation(s.id);
  const speak = speakText(s, label, tr?.headline ?? displayHeadline(s), tr?.tldr ?? tldr);
  const go = (e: React.MouseEvent<HTMLElement>) => { morphFrom(e, s.id); open(); };

  const meta = (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
      <SourceStack sources={s.sources} total={totalSources} />
      <XBadge n={s.x_count} />
      <span className="text-xs text-muted" suppressHydrationWarning>{timeAgo(s.last_updated)}</span>
    </div>
  );

  const chip = (
    <span className="font-mono text-[10px] font-semibold uppercase tracking-[.2em] text-accent">
      {t(`tab.${s.category}`)}{s.location ? <span className="text-muted"> · {s.location}</span> : null}
    </span>
  );

  const menuBtn = onHide && (
    <div className="relative">
      <button aria-label={t("storyOptions")} aria-expanded={menu} onClick={(e) => { e.preventDefault(); setMenu((m) => !m); }}
        className="state grid h-9 w-9 place-items-center rounded-full bg-[var(--bg)]/70 text-fg/80 transition hover:text-fg">
        <svg viewBox="0 0 20 20" className="h-4 w-4 fill-current" aria-hidden><circle cx="4" cy="10" r="1.6" /><circle cx="10" cy="10" r="1.6" /><circle cx="16" cy="10" r="1.6" /></svg>
      </button>
      {menu && (
        <div className="rise absolute right-0 z-20 mt-1 w-56 overflow-hidden rounded-2xl bg-[var(--s3)] text-sm shadow-2xl" onMouseLeave={() => setMenu(false)}>
          <button className="state block w-full px-3.5 py-2.5 text-left" onClick={() => hide("less")}>{t("showLess")} {t(`tab.${s.category}`)}</button>
          {s.sources[0] && <button className="state block w-full px-3.5 py-2.5 text-left" onClick={() => hide("mute")}>{t("mute")} {s.sources[0].name}</button>}
          <button className="state block w-full px-3.5 py-2.5 text-left" onClick={() => hide("hide")}>{t("hideStory")}</button>
        </div>
      )}
    </div>
  );

  if (variant === "lead") {
    return (
      <article data-story data-speak={speak} className="rise glow-card group relative overflow-hidden rounded-[28px]" style={{ ...themeVars(s.category), ...trustEdge(s) }}>
        <Link href={`/story/${s.id}`} onClick={go} className="grid md:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
          <div className="relative">
            <Visual src={s.image} id={s.id} category={s.category} word={s.emphasis} alt={s.headline} data-vt-img className="sheen aspect-[16/9] w-full" eager />
            <div className="absolute left-3 top-3 z-[2]"><TrustBadge c={s} /></div>
          </div>
          <div className="flex min-w-0 flex-col gap-3 p-6 md:p-7">
            {chip}
            <h2 data-vt-title className="text-[clamp(22px,2.2vw,30px)] font-semibold leading-[1.12] tracking-tight line-clamp-4"><StoryHeadline s={s} /></h2>
            <p className="line-clamp-4 text-[15px] leading-relaxed text-fg/70"><StoryTldr id={s.id} text={truncate(tldr, 260)} /></p>
            <CoverageBar c={s} className="mt-auto" />
            {meta}
          </div>
        </Link>
        <div className="absolute right-3 top-3 z-[4]">{menuBtn}</div>
      </article>
    );
  }

  if (variant === "compact") {
    return (
      <div data-story data-speak={speak} style={themeVars(s.category)}>
        <Link href={`/story/${s.id}`} onClick={go} className="group state flex gap-3 rounded-2xl p-2 -mx-2">
          <Visual src={s.image} id={s.id} category={s.category} word={s.emphasis} data-vt-img className="aspect-square w-16 shrink-0 rounded-xl" />
          <div className="min-w-0">
            <h3 data-vt-title className="line-clamp-2 text-[14px] font-medium leading-snug"><StoryHeadline s={s} solid /></h3>
            <div className="mt-1.5 flex items-center gap-2"><VerifyPill c={s} /><span className="text-xs text-muted" suppressHydrationWarning>{timeAgo(s.last_updated)}</span></div>
          </div>
        </Link>
      </div>
    );
  }

  return (
    <article data-story data-speak={speak} className="reveal glow-card group relative overflow-hidden rounded-[24px]" style={{ ...themeVars(s.category), ...trustEdge(s) }}>
      <Link href={`/story/${s.id}`} onClick={go} className="flex flex-col gap-4 p-3 sm:flex-row sm:p-4">
        <div className="relative shrink-0 sm:w-[220px]">
          <Visual src={s.image} id={s.id} category={s.category} word={s.emphasis} data-vt-img className="sheen aspect-[16/9] w-full rounded-[18px] sm:aspect-[3/2]" />
          <div className="absolute left-2 top-2 z-[2]"><TrustBadge c={s} size="sm" /></div>
        </div>
        <div className="min-w-0 flex-1 space-y-2 px-1 pb-1 sm:px-0 sm:py-1">
          {chip}
          <h3 data-vt-title className="pr-8 text-[18px] font-semibold leading-snug tracking-tight line-clamp-3"><StoryHeadline s={s} /></h3>
          {tldr && <p className="line-clamp-2 text-sm leading-relaxed text-fg/65"><StoryTldr id={s.id} text={tldr} /></p>}
          <div className="pt-1">{meta}</div>
        </div>
      </Link>
      <div className="absolute right-3 top-3 z-[4] sm:right-2 sm:top-2">{menuBtn}</div>
    </article>
  );
}
