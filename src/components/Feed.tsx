"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import type { StoryCard as S } from "@/lib/queries";
import { getProfile, track, type Profile } from "@/lib/client";
import { StoryCard } from "./StoryCard";

import { TABS } from "@/lib/tabs";
export { TABS };

function personalise(list: S[], p: Profile): S[] {
  const catTotal = Object.values(p.cats).reduce((a, b) => a + b, 0) || 1;
  return list
    .map((s) => {
      let boost = 1 + 1.5 * ((p.cats[s.category] || 0) / catTotal);
      for (const t of s.tags) boost += Math.min(0.5, (p.tags[t.toLowerCase()] || 0) / 10);
      boost /= 1 + (p.less[s.category] || 0) * 0.5;
      return { s, k: s.score * boost };
    })
    .sort((a, b) => b.k - a.k)
    .map((x) => x.s);
}

export function Feed({ initial, tab, q, city, updatedAt }: { initial: S[]; tab: string; q?: string; city?: string | null; updatedAt: string | null }) {
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [hidden, setHidden] = useState<number[]>([]);
  const [fresh, setFresh] = useState(0);

  useEffect(() => {
    setProfile(getProfile());
    const h = () => setProfile(getProfile());
    addEventListener("kh-profile", h);
    return () => removeEventListener("kh-profile", h);
  }, []);

  useEffect(() => {
    if (q) track({ type: "search", target: q });
    else track({ type: "tab_view", target: tab });
  }, [tab, q]);

  // poll for new stories every 90s; show a pill instead of shifting content under the reader
  useEffect(() => {
    const known = new Set(initial.map((s) => s.id));
    const iv = setInterval(async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const r = await fetch(`/api/feed?tab=${encodeURIComponent(tab === "For you" ? "Top" : tab)}`, { cache: "no-store" });
        const d: { stories: { id: number }[] } = await r.json();
        setFresh(d.stories.slice(0, 20).filter((s) => !known.has(s.id)).length);
      } catch {}
    }, 90_000);
    return () => clearInterval(iv);
  }, [initial, tab]);

  const stories = useMemo(() => {
    const p = profile;
    let list = initial;
    if (p) {
      list = list.filter((s) => !p.hidden.includes(s.id) && !hidden.includes(s.id) && !(s.sources.length === 1 && p.muted.includes(s.sources[0].name)));
      if (tab === "For you") list = personalise(list, p);
    }
    return list;
  }, [initial, profile, hidden, tab]);

  const forYouEmpty = tab === "For you" && profile && Object.keys(profile.cats).length === 0;
  const [lead, ...rest] = stories;

  return (
    <div className="space-y-4">
      <p className="sr-only" aria-live="polite">{fresh > 0 ? `${fresh} new ${fresh === 1 ? "story" : "stories"}` : ""}</p>
      {fresh > 0 && (
        <button onClick={() => { setFresh(0); router.refresh(); track({ type: "refresh_pill" }); }}
          className="rise sticky top-[76px] z-30 mx-auto block rounded-full bg-accent px-4 py-1.5 text-sm font-semibold text-[#0c0b0a] shadow-[0_0_30px_-6px_var(--accent)]">
          ↑ {fresh} new {fresh === 1 ? "story" : "stories"}
        </button>
      )}
      {q && <p className="text-sm text-muted">Results for <b className="text-fg">“{q}”</b> · {stories.length} stories · <Link href={`/ask?q=${encodeURIComponent(q)}`} className="text-accent underline-offset-2 hover:underline">Ask Khabar about this →</Link></p>}
      {tab === "Near you" && <p className="text-sm text-muted">{city ? <>Stories mentioning <b className="text-fg">{city}</b> and your region, based on your approximate location. Nothing is stored beyond the city name.</> : "We couldn't detect your city, so here's national news."}</p>}
      {forYouEmpty && (
        <div className="glass rounded-3xl p-5 text-sm text-muted">
          <b className="text-fg">For you learns as you read.</b> No sign-in: we note which topics you spend time on, only in this browser. Use the ··· menu on any story to see less of a topic.
        </div>
      )}
      {!stories.length && <div className="glass rounded-3xl p-10 text-center text-muted">No stories here yet. Fresh news is pulled every 10 minutes.</div>}
      {lead && <StoryCard s={lead} variant="lead" pos={0} tab={tab} onHide={(id) => setHidden((h) => [...h, id])} />}
      <div className="grid gap-3">
        {rest.map((s, i) => <StoryCard key={s.id} s={s} pos={i + 1} tab={tab} onHide={(id) => setHidden((h) => [...h, id])} />)}
      </div>
      {updatedAt && <p className="pt-4 text-center text-xs text-muted" suppressHydrationWarning>Updated {new Date(updatedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} · sources checked every 10 minutes</p>}
    </div>
  );
}
