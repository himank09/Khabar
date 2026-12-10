"use client";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { StoryCard as S } from "@/lib/queries";
import { themeVars } from "@/lib/theme";
import { track } from "@/lib/client";
import { timeAgo, truncate } from "@/lib/text";
import { StoryHeadline } from "./Translated";
import { VerifyPill, SourceStack } from "./Badges";
import { Visual } from "./Visual";
import { applyTheme } from "./ThemeSync";
import { useT } from "./I18n";

const DURATION = 7000;

/** Full-bleed cinematic carousel of the top stories: ken-burns image, gradient overlay, italic key word, progress bars. */
export function Hero({ stories }: { stories: S[] }) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const osReduce = useReducedMotion();
  const [userReduce, setUserReduce] = useState(false);
  useEffect(() => {
    const check = () => setUserReduce(document.documentElement.classList.contains("a11y-motion"));
    check(); addEventListener("kh-a11y", check);
    return () => removeEventListener("kh-a11y", check);
  }, []);
  const reduce = osReduce || userReduce;
  const t = useT();
  const root = useRef<HTMLElement>(null);
  const touch = useRef<number | null>(null);
  const n = stories.length;
  const go = useCallback((d: number) => setI((x) => (x + d + n) % n), [n]);

  useEffect(() => { if (n) applyTheme(stories[i].category); }, [i, n, stories]);
  useEffect(() => {
    if (paused || n < 2 || reduce) return;
    const tm = setTimeout(() => go(1), DURATION);
    return () => clearTimeout(tm);
  }, [i, paused, n, go, reduce]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      // Only steer the carousel when focus is inside it, so arrow keys keep working everywhere else.
      if (!root.current?.contains(document.activeElement)) return;
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    addEventListener("keydown", k);
    return () => removeEventListener("keydown", k);
  }, [go]);

  if (!n) return null;
  const s = stories[i];

  return (
    <section ref={root}
      onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}
      className="relative isolate h-[520px] overflow-hidden rounded-[28px] border border-line md:h-[560px]"
      style={themeVars(s.category)}
      onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
      onTouchStart={(e) => { touch.current = e.touches[0].clientX; }}
      onTouchEnd={(e) => { if (touch.current == null) return; const dx = e.changedTouches[0].clientX - touch.current; if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1); touch.current = null; }}
      aria-roledescription="carousel" aria-label={t("tab.Top")}>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.div key={s.id} className="absolute inset-0"
          initial={{ opacity: 0, scale: 1.04 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}
          transition={{ duration: 0.9, ease: [0.2, 0.7, 0.2, 1] }}>
          <Visual src={s.image} id={s.id} category={s.category} word={s.emphasis} alt={s.headline} className="absolute inset-0" imgClassName={reduce ? "" : "kenburns"} eager />
        </motion.div>
      </AnimatePresence>
      <div className="absolute inset-0 bg-gradient-to-t from-[#0c0b0a] via-[#0c0b0a]/70 to-[#0c0b0a]/10" />
      <div className="absolute inset-0 bg-gradient-to-r from-[#0c0b0a]/85 via-[#0c0b0a]/30 to-transparent" />
      
      <div className="relative z-10 flex h-full flex-col justify-end p-6 md:p-10">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={s.id} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.55, ease: [0.2, 0.7, 0.2, 1] }} className="max-w-3xl"
            aria-live={paused ? "polite" : "off"} aria-roledescription="slide" aria-label={`${i + 1} / ${n}`}>
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-fg/30 bg-black/30 px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-[.2em] text-fg/90 backdrop-blur">{t(`tab.${s.category}`)}</span>
              <VerifyPill c={s} />
              {s.location && <span className="text-xs text-fg/70">{s.location}</span>}
              <span className="text-xs text-fg/60" suppressHydrationWarning>· {timeAgo(s.last_updated)}</span>
            </div>
            <Link href={`/story/${s.id}`} onClick={() => track({ type: "story_open", cluster_id: s.id, value: i, meta: { tab: "hero", category: s.category } })}>
              <h2 className="text-[34px] font-semibold leading-[1.04] tracking-tight md:text-[56px]">
                <StoryHeadline s={s} />
              </h2>
            </Link>
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-fg/80 md:text-lg">{truncate(s.summary?.tldr || s.snippet || "", 220)}</p>
            <div className="mt-5 flex flex-wrap items-center gap-4">
              <Link href={`/story/${s.id}`} className="inline-flex items-center gap-2 rounded-full bg-fg px-5 py-2.5 text-sm font-semibold text-[#0c0b0a] transition hover:scale-[1.03]">
                {t("readStory")} <span aria-hidden>→</span>
              </Link>
              <SourceStack sources={s.sources} total={s.sources.length} />
            </div>
          </motion.div>
        </AnimatePresence>

        <div className="mt-8 flex items-center gap-3">
          <div className="flex flex-1 gap-1.5">
            {stories.map((x, k) => (
              <button key={x.id} onClick={() => setI(k)} aria-label={`${k + 1}: ${x.headline}`} aria-current={k === i ? "true" : undefined} className="group h-6 flex-1 py-2.5">
                <span className="block h-1 overflow-hidden rounded-full bg-white/15">
                  <span className={`block h-full rounded-full ${k < i ? "w-full" : k === i ? "" : "w-0"}`}
                    style={k === i ? { background: "var(--accent)", width: paused || reduce ? "100%" : undefined, animation: paused || reduce ? undefined : `hero-progress ${DURATION}ms linear forwards` } : { background: "rgba(255,255,255,.6)" }} />
                </span>
              </button>
            ))}
          </div>
          <div className="flex gap-1.5">
            <button onClick={() => go(-1)} aria-label="Previous" className="glass grid h-9 w-9 place-items-center rounded-full transition hover:bg-white/15">←</button>
            <button onClick={() => go(1)} aria-label="Next" className="glass grid h-9 w-9 place-items-center rounded-full transition hover:bg-white/15">→</button>
          </div>
        </div>
      </div>
      <style>{`@keyframes hero-progress { from { width: 0 } to { width: 100% } }`}</style>
    </section>
  );
}
