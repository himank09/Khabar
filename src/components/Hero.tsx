"use client";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { StoryCard as S } from "@/lib/queries";
import { themeVars } from "@/lib/theme";
import { track } from "@/lib/client";
import { timeAgo, truncate } from "@/lib/text";
import { StoryHeadline, StoryTldr } from "./Translated";
import { SourceStack, TrustBadge, trustEdge, useVerifyLabel } from "./Badges";
import { verification } from "@/lib/verify";
import { morphFrom } from "./cardKit";
import { Visual } from "./Visual";
import { applyTheme } from "./ThemeSync";
import { useT } from "./I18n";

const DURATION = 7000;

/** Top-stories carousel: the photo whole in a 16:9 frame, a wide text column, trust badge on the picture, spring slides. */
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
  const vl = useVerifyLabel();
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
  const open = () => track({ type: "story_open", cluster_id: s.id, value: i, meta: { tab: "hero", category: s.category } });

  const spring = { type: "spring" as const, stiffness: 260, damping: 30, mass: 0.9 };
  return (
    <section ref={root} data-story data-speak={`${vl(verification(s))}${s.trust ? `, trust ${s.trust.score}` : ""}. ${s.headline}`}
      onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}
      className="glow-card relative isolate overflow-hidden rounded-[32px]"
      style={{ ...themeVars(s.category), ...trustEdge(s) }}
      onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
      onTouchStart={(e) => { touch.current = e.touches[0].clientX; }}
      onTouchEnd={(e) => { if (touch.current == null) return; const dx = e.changedTouches[0].clientX - touch.current; if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1); touch.current = null; }}
      aria-roledescription="carousel" aria-label={t("tab.Top")}>
      <div className="grid lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        {/* picture: fixed 16:9 frame, whole photo, no zooming */}
        <div className="relative aspect-[16/9] overflow-hidden lg:aspect-auto lg:min-h-[460px]">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.div key={s.id} className="absolute inset-0"
              initial={reduce ? false : { opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={reduce ? { opacity: 0 } : { opacity: 0, x: -40 }}
              transition={spring}>
              <Link href={`/story/${s.id}`} tabIndex={-1} aria-hidden onClick={(e) => { morphFrom(e, s.id); open(); }} className="block h-full">
                <Visual src={s.image} id={s.id} category={s.category} word={s.emphasis} alt={s.headline} data-vt-img className="absolute inset-0 zoom-soft" eager />
              </Link>
            </motion.div>
          </AnimatePresence>
          <div className="absolute left-4 top-4 z-[2]"><TrustBadge c={s} size="md" /></div>
        </div>

        <div className="relative flex min-w-0 flex-col p-6 md:p-8 lg:p-10">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={s.id} initial={reduce ? false : { opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} exit={reduce ? { opacity: 0 } : { opacity: 0, y: -10 }}
              transition={spring} className="flex flex-1 flex-col"
              aria-live={paused ? "polite" : "off"} aria-roledescription="slide" aria-label={`${i + 1} / ${n}`}>
              <div className="mb-4 flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-accent/15 px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-[.2em] text-accent">{t(`tab.${s.category}`)}</span>
                {s.location && <span className="text-xs text-fg/70">{s.location}</span>}
                <span className="text-xs text-fg/60" suppressHydrationWarning>· {timeAgo(s.last_updated)}</span>
              </div>
              <Link href={`/story/${s.id}`} onClick={(e) => { morphFrom(e, s.id); open(); }}>
                <h2 data-vt-title className="line-clamp-4 text-[clamp(26px,2.9vw,44px)] font-semibold leading-[1.08] tracking-tight">
                  <StoryHeadline s={s} />
                </h2>
              </Link>
              <p className="mt-4 line-clamp-4 text-base leading-relaxed text-fg/75 md:text-[17px]"><StoryTldr id={s.id} text={truncate(s.summary?.tldr || s.snippet || "", 240)} /></p>
              <div className="mt-auto flex flex-wrap items-center gap-4 pt-6">
                <Link href={`/story/${s.id}`} onClick={(e) => { morphFrom(e, s.id); open(); }} className="morph state inline-flex items-center gap-2 bg-accent px-5 py-3 text-sm font-semibold text-[var(--on-accent)]">
                  {t("readStory")} <span aria-hidden>→</span>
                </Link>
                <SourceStack sources={s.sources} total={s.sources.length} />
              </div>
            </motion.div>
          </AnimatePresence>

          <div className="mt-7 flex items-center gap-3">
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
              <button onClick={() => go(-1)} aria-label={t("previous")} className="morph state grid h-10 w-10 place-items-center bg-[var(--s3)]">←</button>
              <button onClick={() => go(1)} aria-label={t("next")} className="morph state grid h-10 w-10 place-items-center bg-[var(--s3)]">→</button>
            </div>
          </div>
        </div>
      </div>
      <style>{`@keyframes hero-progress { from { width: 0 } to { width: 100% } }`}</style>
    </section>
  );
}
