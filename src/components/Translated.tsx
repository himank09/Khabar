"use client";
import { useEffect, useState } from "react";
import type { StoryTranslation } from "@/lib/translate";
import { Headline, displayHeadline } from "./Headline";
import { useLang } from "./I18n";

/* One shared batcher: every headline on screen asks for its translation, and they go out as one request per tick. */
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
    for (let i = 0; i < ids.length; i += 30) {
      const chunk = ids.slice(i, i + 30);
      fetch(`/api/translate?lang=${lang}&ids=${chunk.join(",")}`).then((r) => r.json()).catch(() => ({}))
        .then((res: Record<string, StoryTranslation>) => {
          for (const id of chunk) {
            const k = `${lang}:${id}`;
            const v = res[id] ?? null;
            memo.set(k, v);
            (waiting.get(k) ?? []).forEach((f) => f(v));
            waiting.delete(k);
          }
        });
    }
  }
}

export function useHeadlineTranslation(id: number) {
  const lang = useLang();
  const k = `${lang.code}:${id}`;
  const [t, setT] = useState<StoryTranslation | null | undefined>(lang.code === "en" ? null : memo.get(k));
  useEffect(() => {
    if (lang.code === "en") return;
    if (memo.has(k)) { setT(memo.get(k)); return; }
    waiting.set(k, [...(waiting.get(k) ?? []), setT]);
    queue.push({ id, lang: lang.code });
    if (!timer) timer = setTimeout(flush, 60);
  }, [k, id, lang.code]);
  return { t, loading: lang.code !== "en" && t === undefined };
}

/** A story headline in the reader's language, with the key word still set in italic accent. */
export function StoryHeadline({ s, solid }: { s: { id: number; headline: string; punchy_headline?: string | null; emphasis?: string | null }; solid?: boolean }) {
  const { t, loading } = useHeadlineTranslation(s.id);
  if (t?.headline) return <Headline text={t.headline} emphasis={t.emphasis} solid={solid} />;
  return <span className={loading ? "opacity-60 transition-opacity" : "transition-opacity"}><Headline text={displayHeadline(s)} emphasis={s.emphasis} solid={solid} /></span>;
}
