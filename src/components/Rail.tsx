"use client";
import Link from "next/link";
import type { StoryCard as S } from "@/lib/queries";
import { theme } from "@/lib/theme";
import { track } from "@/lib/client";
import { timeAgo, truncate } from "@/lib/text";
import { StoryHeadline } from "./Translated";
import { VerifyPill } from "./Badges";
import { Visual } from "./Visual";
import { useT } from "./I18n";

/** A vertical section block: heading, one lead story, then a 2–3 column grid. No horizontal scrolling. */
export function Rail({ category, stories }: { category: string; stories: S[] }) {
  const th = theme(category);
  const t = useT();
  if (!stories.length) return null;
  const [lead, ...rest] = stories;
  const open = (s: S, i: number) => track({ type: "story_open", cluster_id: s.id, value: i, meta: { tab: `section:${category}`, category: s.category } });
  const id = `sec-${category.toLowerCase()}`;
  return (
    <section className="reveal" aria-labelledby={id}>
      <div className="mb-4 flex items-end justify-between gap-4 border-b border-line pb-3">
        <h2 id={id} className="display text-[30px] leading-none md:text-[34px]">
          <span aria-hidden className="mr-2 text-accent">{th.glyph}</span>{t(`tab.${category}`)}
        </h2>
        <Link href={`/?tab=${encodeURIComponent(category)}`} className="text-sm text-muted transition hover:text-accent">{t("seeAll")} →</Link>
      </div>
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        <Link href={`/story/${lead.id}`} onClick={() => open(lead, 0)} className="glow-card glass group overflow-hidden rounded-3xl md:col-span-2 xl:row-span-2">
          <Visual src={lead.image} id={lead.id} category={lead.category} word={lead.emphasis} alt={lead.headline} className="aspect-[16/9] w-full" imgClassName="transition duration-700 group-hover:scale-105" />
          <div className="space-y-2.5 p-5">
            <VerifyPill c={lead} />
            <h3 className="text-[22px] font-semibold leading-snug tracking-tight md:text-[26px]"><StoryHeadline s={lead} /></h3>
            <p className="line-clamp-3 text-[15px] leading-relaxed text-fg/70">{truncate(lead.summary?.tldr || lead.snippet || "", 220)}</p>
            <p className="text-xs text-muted" suppressHydrationWarning>{lead.sources[0]?.name}{lead.sources.length > 1 ? ` +${lead.sources.length - 1}` : ""} · {timeAgo(lead.last_updated)}</p>
          </div>
        </Link>
        {rest.slice(0, 4).map((s, i) => (
          <Link key={s.id} href={`/story/${s.id}`} onClick={() => open(s, i + 1)} className="glow-card glass group flex gap-4 overflow-hidden rounded-3xl p-3 xl:flex-col xl:p-0">
            <Visual src={s.image} id={s.id} category={s.category} word={s.emphasis} className="h-24 w-28 shrink-0 rounded-2xl xl:aspect-[16/9] xl:h-auto xl:w-full xl:rounded-none" imgClassName="transition duration-700 group-hover:scale-105" />
            <div className="min-w-0 space-y-2 xl:p-4 xl:pt-0">
              <h3 className="line-clamp-3 text-[16px] font-semibold leading-snug"><StoryHeadline s={s} /></h3>
              <p className="text-xs text-muted" suppressHydrationWarning>{s.sources[0]?.name} · {timeAgo(s.last_updated)}</p>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
