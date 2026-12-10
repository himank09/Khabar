import Link from "next/link";
import { Suspense } from "react";
import { after } from "next/server";
import { Feed } from "@/components/Feed";
import { Tabs } from "@/components/Tabs";
import { Tracker } from "@/components/Tracker";
import { StoryCard } from "@/components/StoryCard";
import { Hero } from "@/components/Hero";
import { Rail } from "@/components/Rail";
import { ThemeSync } from "@/components/ThemeSync";
import { Scores, TodayBand, TodaySkeleton } from "@/components/TodayBand";
import { getFeed, lastIngest, type StoryCard as S } from "@/lib/queries";
import { geoFromHeaders, IN_STATES } from "@/lib/geo";
import { isStale, runIngest } from "@/lib/ingest";
import { localHeadlines } from "@/lib/local";
import { TABS } from "@/lib/tabs";
import { RAIL_ORDER, theme, themeVars } from "@/lib/theme";
import { sql } from "@/lib/db";
import { timeAgo } from "@/lib/text";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

async function mostRead(): Promise<S[]> {
  const rows = await sql<{ cluster_id: string }[]>`select cluster_id from events where type in ('story_view','source_click') and cluster_id is not null and ts > now() - interval '24 hours' group by cluster_id order by count(distinct visitor_id) desc limit 5`;
  return rows.length ? getFeed({ ids: rows.map((r) => Number(r.cluster_id)), limit: 5 }) : [];
}

function SideBox({ title, children, dot }: { title: string; children: React.ReactNode; dot?: string }) {
  return (
    <section className="glass rounded-3xl p-5">
      <h4 className="flex items-center gap-2 font-mono text-[10px] font-semibold uppercase tracking-[.2em] text-muted">
        {dot && <span className={`h-1.5 w-1.5 animate-pulse rounded-full ${dot}`} />}{title}
      </h4>
      <div className="mt-1">{children}</div>
    </section>
  );
}

export default async function Home({ searchParams }: { searchParams: Promise<{ tab?: string; q?: string }> }) {
  const sp = await searchParams;
  const tab = sp.tab && TABS.includes(sp.tab) ? sp.tab : "Top";
  const q = sp.q?.trim().slice(0, 100) || undefined;
  const isFront = tab === "Top" && !q;

  // Lazy freshness guarantee: if the scheduled job is late, a visit kicks off ingestion in the background.
  try { if (await isStale(14)) after(() => runIngest("lazy").catch(() => {})); } catch {}

  const geo = await geoFromHeaders();
  const state = geo.country === "IN" && geo.region ? IN_STATES[geo.region] ?? null : null;
  let stories: S[] = [];
  let local: Awaited<ReturnType<typeof localHeadlines>> = [];
  if (q) stories = await getFeed({ q, limit: 50 });
  else if (tab === "Near you") {
    const place = geo.city || state;
    if (place) {
      const [a, b, l] = await Promise.all([getFeed({ location: place, limit: 20 }), state && state !== place ? getFeed({ location: state, limit: 20 }) : Promise.resolve([]), localHeadlines(place)]);
      const ids = new Set<number>();
      stories = [...a, ...b].filter((s) => (ids.has(s.id) ? false : (ids.add(s.id), true)));
      local = l;
    }
    if (!stories.length) stories = await getFeed({ category: "India", limit: 30 });
  } else stories = await getFeed({ category: tab === "For you" ? undefined : tab, limit: tab === "For you" ? 100 : 60 });

  const [run, popular, developing, pool] = await Promise.all([
    lastIngest(),
    mostRead(),
    sql<{ id: number }[]>`select id::int from clusters where last_updated > now() - interval '6 hours' and source_count <= 1 and (x_count + source_count) >= 1 order by last_updated desc limit 6`.then((r) => (r.length ? getFeed({ ids: r.map((x) => x.id), limit: 6 }) : [])),
    isFront ? getFeed({ limit: 220 }) : Promise.resolve([] as S[]),
  ]);

  // Front page: hero = top stories (prefer ones with a photo), rails = per-section, feed = the rest.
  let hero: S[] = [];
  const rails: { cat: string; list: S[] }[] = [];
  if (isFront) {
    const top = stories.slice(0, 14);
    hero = [...top.filter((s) => s.image), ...top.filter((s) => !s.image)].slice(0, 5);
    const used = new Set(hero.map((s) => s.id));
    for (const cat of RAIL_ORDER) {
      const list = pool.filter((s) => s.category === cat && !used.has(s.id)).slice(0, 10);
      if (list.length >= 3) { rails.push({ cat, list }); list.slice(0, 4).forEach((s) => used.add(s.id)); }
    }
    stories = stories.filter((s) => !hero.some((h) => h.id === s.id));
  }
  const th = theme(tab);
  const headlinesForToday = (isFront ? [...hero, ...stories] : stories).slice(0, 6).map((s) => s.headline);

  return (
    <main className="mx-auto max-w-7xl space-y-10 px-4 pb-24 pt-4">
      <Tracker />
      <ThemeSync cat={isFront ? hero[0]?.category ?? null : tab} />

      {isFront && (
        <>
          <Suspense fallback={<TodaySkeleton />}>
            <TodayBand headlines={headlinesForToday} />
          </Suspense>
          <Hero stories={hero} />
          <Suspense fallback={<div className="skeleton h-36 rounded-3xl" />}>
            <Scores />
          </Suspense>
        </>
      )}

      <div className="sticky top-[68px] z-30"><Tabs active={q ? "" : tab} /></div>

      {!isFront && !q && (
        <section className="rise glass relative overflow-hidden rounded-[28px] p-7 md:p-10" style={themeVars(tab)}>
          <div className="pointer-events-none absolute -right-10 -top-20 h-64 w-64 rounded-full opacity-50 blur-3xl" style={{ background: th.a }} />
          <div className="pointer-events-none absolute -bottom-24 left-1/3 h-56 w-56 rounded-full opacity-30 blur-3xl" style={{ background: th.b }} />
          <p className="font-mono text-[10px] uppercase tracking-[.25em] text-muted">Section</p>
          <h1 className="display mt-2 text-5xl md:text-7xl">
            {tab === "For you" ? <>Made <em className="kw">for you</em></> : tab === "Near you" ? <>Near <em className="kw">{geo.city || state || "you"}</em></> : <>{th.label.split(" ")[0]} <em className="kw">{th.label.split(" ").slice(1).join(" ") || tab}</em></>}
          </h1>
          <p className="mt-3 max-w-xl text-fg/70">{stories.length} stories, each one merged from every outlet that covered it.</p>
        </section>
      )}

      {isFront && rails.length > 0 && (
        <div className="space-y-12">
          {rails.map((r) => <Rail key={r.cat} category={r.cat} stories={r.list} />)}
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
        <div>
          {isFront && <h2 className="display mb-5 text-[32px]">The full <em className="kw">feed</em><span className="ml-3 align-middle font-sans text-xs text-muted">ranked by importance, not clicks</span></h2>}
          <Feed initial={stories} tab={tab} q={q} city={geo.city || state} updatedAt={run?.finished_at ? new Date(run.finished_at).toISOString() : null} />
        </div>
        <aside className="space-y-5 lg:sticky lg:top-[130px] lg:self-start">
          {local.length > 0 && (
            <SideBox title={`Live from ${geo.city || state}`}>
              <ul className="divide-y divide-line">
                {local.slice(0, 8).map((l) => (
                  <li key={l.url} className="py-2.5">
                    <a href={l.url} target="_blank" rel="noopener noreferrer" className="text-sm leading-snug hover:text-accent">{l.title}</a>
                    <div className="mt-0.5 text-xs text-muted" suppressHydrationWarning>{l.sourceName} · {timeAgo(l.publishedAt)}</div>
                  </li>
                ))}
              </ul>
            </SideBox>
          )}
          {developing.length > 0 && (
            <SideBox title="Developing" dot="bg-amber-400">
              <div className="divide-y divide-line">{developing.map((s, i) => <StoryCard key={s.id} s={s} variant="compact" pos={i} tab="developing" />)}</div>
            </SideBox>
          )}
          {popular.length > 0 && (
            <SideBox title="Most read today">
              <div className="divide-y divide-line">{popular.map((s, i) => <StoryCard key={s.id} s={s} variant="compact" pos={i} tab="popular" />)}</div>
            </SideBox>
          )}
          <section className="glass rounded-3xl p-5 text-xs leading-relaxed text-muted">
            <p className="display text-xl text-fg">How <em className="kw">Khabar</em> works</p>
            <p className="mt-2">Every 10 minutes I check 17 newsroom feeds, Google News (hundreds of outlets), 14 X accounts, Hacker News and Bluesky. Reports about the same event become one story, summarised by AI. The verification meter counts independent outlets, and every claim links to its source.</p>
            <Link href="/ask" className="mt-3 inline-block font-semibold text-accent hover:underline">Ask the news →</Link>
          </section>
        </aside>
      </div>
    </main>
  );
}
