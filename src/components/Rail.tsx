"use client";
import Link from "next/link";
import { useRef } from "react";
import type { StoryCard as S } from "@/lib/queries";
import { theme, themeVars } from "@/lib/theme";
import { track } from "@/lib/client";
import { timeAgo } from "@/lib/text";
import { Headline, displayHeadline } from "./Headline";
import { VerifyPill } from "./Badges";
import { Visual } from "./Visual";
import { applyTheme } from "./ThemeSync";

/** A horizontal, snap-scrolling "poster" rail for one section, in that section's colours. */
export function Rail({ category, stories }: { category: string; stories: S[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const th = theme(category);
  if (!stories.length) return null;
  const scroll = (d: number) => ref.current?.scrollBy({ left: d * ref.current.clientWidth * 0.8, behavior: "smooth" });
  const [title, ...rest] = th.label.split(" ");
  return (
    <section className="reveal" style={themeVars(category)} onMouseEnter={() => applyTheme(category)}>
      <div className="mb-3 flex items-end justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="h-8 w-1.5 rounded-full" style={{ background: `linear-gradient(${th.a}, ${th.b})` }} />
          <h2 className="display text-[28px] leading-none md:text-[32px]">{title} <em className="kw">{rest.join(" ")}</em></h2>
        </div>
        <div className="flex items-center gap-2">
          <Link href={`/?tab=${encodeURIComponent(category)}`} className="text-xs text-muted transition hover:text-fg" onClick={() => applyTheme(category)}>See all →</Link>
          <button onClick={() => scroll(-1)} aria-label="Scroll left" className="glass hidden h-8 w-8 place-items-center rounded-full text-sm hover:bg-white/15 md:grid">←</button>
          <button onClick={() => scroll(1)} aria-label="Scroll right" className="glass hidden h-8 w-8 place-items-center rounded-full text-sm hover:bg-white/15 md:grid">→</button>
        </div>
      </div>
      <div ref={ref} className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth px-4 pb-3">
        {stories.map((s, i) => (
          <Link key={s.id} href={`/story/${s.id}`} onClick={() => track({ type: "story_open", cluster_id: s.id, value: i, meta: { tab: `rail:${category}`, category: s.category } })}
            className="glow-card glass group w-[270px] shrink-0 snap-start overflow-hidden rounded-3xl md:w-[300px]">
            <div className="relative">
              <Visual src={s.image} id={s.id} category={s.category} word={s.emphasis} className="aspect-[4/3] w-full" imgClassName="transition duration-700 group-hover:scale-110" />
              <div className="absolute inset-0 bg-gradient-to-t from-[#07060c] via-transparent to-transparent" />
              <div className="absolute left-3 top-3"><VerifyPill c={s} /></div>
            </div>
            <div className="space-y-2 p-4 pt-2">
              <h3 className="line-clamp-3 text-[17px] font-semibold leading-snug"><Headline text={displayHeadline(s)} emphasis={s.emphasis} /></h3>
              <div className="flex items-center gap-2 text-[11px] text-muted">
                <span className="truncate">{s.sources[0]?.name}{s.sources.length > 1 ? ` +${s.sources.length - 1}` : ""}</span>
                <span suppressHydrationWarning>· {timeAgo(s.last_updated)}</span>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
