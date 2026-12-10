"use client";
import Link from "next/link";
import type { StoryCard as S } from "@/lib/queries";
import { theme } from "@/lib/theme";
import { track } from "@/lib/client";
import { timeAgo, truncate } from "@/lib/text";
import { StoryHeadline, StoryTldr } from "./Translated";
import { TrustBadge, VerifyPill, trustEdge, useVerifyLabel } from "./Badges";
import { verification } from "@/lib/verify";
import { morphFrom } from "./cardKit";
import { Visual } from "./Visual";
import { useT } from "./I18n";

/** A vertical section block: heading, one lead story, then a 2–3 column grid. No horizontal scrolling. */
export function Rail({ category, stories }: { category: string; stories: S[] }) {
  const th = theme(category);
  const t = useT();
  const vl = useVerifyLabel();
  const say = (s: S) => `${vl(verification(s))}${s.trust ? `, trust ${s.trust.score}` : ""}. ${s.headline}`;
  if (!stories.length) return null;
  const [lead, ...rest] = stories;
  const open = (s: S, i: number) => track({ type: "story_open", cluster_id: s.id, value: i, meta: { tab: `section:${category}`, category: s.category } });
  const id = `sec-${category.toLowerCase()}`;
  return (
    <section className="reveal" aria-labelledby={id}>
      <div className="mb-5 flex items-end justify-between gap-4">
        <h2 id={id} className="display text-[30px] leading-none md:text-[34px]">
          <span aria-hidden className="mr-2 text-accent">{th.glyph}</span>{t(`tab.${category}`)}
        </h2>
        <Link href={`/?tab=${encodeURIComponent(category)}`} className="morph state bg-[var(--s2)] px-4 py-2 text-sm text-fg/80">{t("seeAll")} →</Link>
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <article data-story data-speak={say(lead)} className="glow-card group overflow-hidden rounded-[28px] md:col-span-2 xl:row-span-2" style={trustEdge(lead)}>
          <Link href={`/story/${lead.id}`} onClick={(e) => { morphFrom(e, lead.id); open(lead, 0); }} className="flex h-full flex-col">
            <div className="relative xl:flex-1">
              <Visual src={lead.image} id={lead.id} category={lead.category} word={lead.emphasis} alt={lead.headline} data-vt-img className="sheen aspect-[16/9] w-full xl:aspect-auto xl:h-full xl:min-h-[300px]" />
              <div className="absolute left-3 top-3 z-[2]"><TrustBadge c={lead} /></div>
            </div>
            <div className="space-y-2.5 p-5">
              <h3 data-vt-title className="line-clamp-3 text-[22px] font-semibold leading-snug tracking-tight md:text-[26px]"><StoryHeadline s={lead} /></h3>
              <p className="line-clamp-3 text-[15px] leading-relaxed text-fg/70"><StoryTldr id={lead.id} text={truncate(lead.summary?.tldr || lead.snippet || "", 220)} /></p>
              <p className="text-xs text-muted" suppressHydrationWarning>{lead.sources[0]?.name}{lead.sources.length > 1 ? ` +${lead.sources.length - 1}` : ""} · {timeAgo(lead.last_updated)}</p>
            </div>
          </Link>
        </article>
        {rest.slice(0, 4).map((s, i) => (
          <article key={s.id} data-story data-speak={say(s)} className="glow-card group overflow-hidden rounded-[24px]" style={trustEdge(s)}>
            <Link href={`/story/${s.id}`} onClick={(e) => { morphFrom(e, s.id); open(s, i + 1); }} className="flex gap-4 p-3 xl:flex-col xl:p-0">
              <div className="relative w-32 shrink-0 xl:w-full">
                <Visual src={s.image} id={s.id} category={s.category} word={s.emphasis} data-vt-img className="sheen aspect-[3/2] w-full rounded-[16px] xl:aspect-[16/9] xl:rounded-none" />
                <div className="absolute left-2 top-2 z-[2] hidden xl:block"><TrustBadge c={s} size="sm" /></div>
              </div>
              <div className="min-w-0 space-y-2 xl:p-4 xl:pt-0">
                <span className="xl:hidden"><VerifyPill c={s} /></span>
                <h3 data-vt-title className="line-clamp-3 text-[16px] font-semibold leading-snug"><StoryHeadline s={s} /></h3>
                <p className="text-xs text-muted" suppressHydrationWarning>{s.sources[0]?.name} · {timeAgo(s.last_updated)}</p>
              </div>
            </Link>
          </article>
        ))}
      </div>
    </section>
  );
}
