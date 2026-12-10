"use client";
import { createContext, useContext, useEffect, useState } from "react";
import type { StoryTranslation } from "@/lib/translate";
import { Headline, displayHeadline } from "./Headline";
import { useLang } from "./I18n";

/*
 * Every story card on screen asks for its translation; requests made in the same tick go out together as one
 * batched call, so a language switch translates the whole page at once. Translations that already exist are
 * seeded from the server render (see <TranslationSeed>), so most cards never wait at all.
 */
const memo = new Map<string, StoryTranslation | null>();
const waiting = new Map<string, ((t: StoryTranslation | null) => void)[]>();
let queue: { id: number; lang: string }[] = [];
let timer: ReturnType<typeof setTimeout> | null = null;

function flush() {
  timer = null;
  const byLang = new Map<string, number[]>();
  for (const q of queue) byLang.set(q.lang, [...(byLang.get(q.lang) ?? []), q.id]);
  queue = [];
  for (const [lang, all] of byLang) {
    const ids = [...new Set(all)];
    for (let i = 0; i < ids.length; i += 80) {
      const chunk = ids.slice(i, i + 80);
      fetch(`/api/translate?lang=${lang}&ids=${chunk.join(",")}`).then((r) => r.json()).catch(() => ({}))
        .then((res: Record<string, StoryTranslation>) => {
          for (const id of chunk) {
            const k = `${lang}:${id}`;
            const r = res[id];
            const v = r ? { ...r, tldr: r.tldr ?? null } : null;
            memo.set(k, v);
            (waiting.get(k) ?? []).forEach((f) => f(v));
            waiting.delete(k);
          }
        });
    }
  }
}

const Seed = createContext<{ lang: string; data: Record<number, StoryTranslation> }>({ lang: "en", data: {} });

/** Translations that already exist, passed down from the server render so cards show them on first paint. */
export function TranslationSeed({ lang, data, children }: { lang: string; data: Record<number, StoryTranslation>; children: React.ReactNode }) {
  if (typeof window !== "undefined") for (const [id, t] of Object.entries(data)) memo.set(`${lang}:${id}`, t);
  return <Seed.Provider value={{ lang, data }}>{children}</Seed.Provider>;
}

export function useStoryTranslation(id: number) {
  const lang = useLang();
  const k = `${lang.code}:${id}`;
  const seed = useContext(Seed);
  const seeded = seed.lang === lang.code ? seed.data[id] : undefined;
  // During server render and hydration only the seed is used, so both sides render the same text.
  const [state, setState] = useState<{ k: string; t: StoryTranslation | null | undefined }>(() => ({ k, t: lang.code === "en" ? null : seeded }));
  const t = state.k === k ? state.t ?? seeded : lang.code === "en" ? null : seeded ?? memo.get(k);
  useEffect(() => {
    if (lang.code === "en") return;
    // A cached entry from before one-line summaries were translated has no "tldr" yet: fetch the full card.
    const have = memo.get(k);
    if (memo.has(k) && (have === null || have?.tldr !== undefined)) { setState({ k, t: have }); return; }
    const cb = (v: StoryTranslation | null) => setState({ k, t: v });
    waiting.set(k, [...(waiting.get(k) ?? []), cb]);
    queue.push({ id, lang: lang.code });
    if (!timer) timer = setTimeout(flush, 40);
  }, [k, id, lang.code]);
  return { t, loading: lang.code !== "en" && t === undefined, lang: lang.code };
}

/** A story headline in the reader's language, with the key word still set in italic accent. */
export function StoryHeadline({ s, solid }: { s: { id: number; headline: string; punchy_headline?: string | null; emphasis?: string | null }; solid?: boolean }) {
  const { t, loading } = useStoryTranslation(s.id);
  if (t?.headline) return <span className="tr-in"><Headline text={t.headline} emphasis={t.emphasis} solid={solid} /></span>;
  return <span className={loading ? "tr-loading" : undefined}><Headline text={displayHeadline(s)} emphasis={s.emphasis} solid={solid} /></span>;
}

/** The one-line summary of a story in the reader's language. */
export function StoryTldr({ id, text }: { id: number; text: string }) {
  const { t, loading } = useStoryTranslation(id);
  if (t?.tldr) return <span className="tr-in">{t.tldr}</span>;
  return <span className={loading ? "tr-loading" : undefined}>{text}</span>;
}

const full = new Map<string, Promise<StoryTranslation | null>>();
/** The full translated story (summary + report titles), fetched once per page and shared between components. */
export function useFullStoryTranslation(id: number, enabled = true) {
  const lang = useLang();
  const k = `${lang.code}:${id}`;
  const [state, setState] = useState<{ k: string; t: StoryTranslation | null | undefined }>({ k, t: lang.code === "en" || !enabled ? null : undefined });
  useEffect(() => {
    if (lang.code === "en" || !enabled) { setState({ k, t: null }); return; }
    if (!full.has(k)) full.set(k, fetch(`/api/translate?id=${id}&lang=${lang.code}`).then((r) => r.json()).then((d: StoryTranslation | null) => (d?.headline ? d : null)).catch(() => null));
    let live = true;
    full.get(k)!.then((d) => { if (live) setState({ k, t: d }); });
    return () => { live = false; };
  }, [k, id, lang.code, enabled]);
  return state.k === k ? state.t : undefined;
}

/** A report's original title with its translation underneath. */
export function TimelineTitle({ storyId, itemId, title }: { storyId: number; itemId: number; title: string }) {
  const tr = useFullStoryTranslation(storyId);
  const lang = useLang();
  const line = tr?.titles?.[String(itemId)];
  return (
    <>
      <span lang="en">{title}</span>
      {line && line !== title && <span lang={lang.code} className="tr-in mt-1 block text-[15px] text-fg/70">{line}</span>}
    </>
  );
}
