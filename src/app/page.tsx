import Link from "next/link";
import { after } from "next/server";
import { Feed } from "@/components/Feed";
import { Tabs } from "@/components/Tabs";
import { Tracker } from "@/components/Tracker";
import { StoryCard } from "@/components/StoryCard";
import { getFeed, lastIngest, type StoryCard as S } from "@/lib/queries";
import { geoFromHeaders, IN_STATES } from "@/lib/geo";
import { isStale, runIngest } from "@/lib/ingest";
import { localHeadlines } from "@/lib/local";
import { TABS } from "@/lib/tabs";
import { sql } from "@/lib/db";
import { timeAgo } from "@/lib/text";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

async function mostRead(): Promise<S[]> {
  const rows = await sql<{ cluster_id: string }[]>`select cluster_id from events where type in ('story_view','source_click') and cluster_id is not null and ts > now() - interval '24 hours' group by cluster_id order by count(distinct visitor_id) desc limit 5`;
  return rows.length ? getFeed({ ids: rows.map((r) => Number(r.cluster_id)), limit: 5 }) : [];
}

export default async function Home({ searchParams }: { searchParams: Promise<{ tab?: string; q?: string }> }) {
  const sp = await searchParams;
  const tab = sp.tab && TABS.includes(sp.tab) ? sp.tab : "Top";
  const q = sp.q?.trim().slice(0, 100) || undefined;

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

  const [run, popular, developing] = await Promise.all([
    lastIngest(),
    mostRead(),
    sql<{ id: number }[]>`select id::int from clusters where last_updated > now() - interval '6 hours' and source_count <= 1 and (x_count + source_count) >= 1 order by last_updated desc limit 6`.then((r) => (r.length ? getFeed({ ids: r.map((x) => x.id), limit: 6 }) : [])),
  ]);

  return (
    <main className="mx-auto max-w-6xl px-4 pb-20 pt-4">
      <Tracker />
      <Tabs active={q ? "" : tab} />
      <div className="mt-5 grid gap-8 lg:grid-cols-[1fr_300px]">
        <Feed initial={stories} tab={tab} q={q} city={geo.city || state} updatedAt={run?.finished_at ? new Date(run.finished_at).toISOString() : null} />
        <aside className="space-y-6 lg:sticky lg:top-20 lg:self-start">
          {local.length > 0 && (
            <section className="rounded-2xl border border-line bg-card p-4">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted">Live from {geo.city || state}</h4>
              <ul className="mt-2 divide-y divide-line">
                {local.slice(0, 8).map((l) => (
                  <li key={l.url} className="py-2.5">
                    <a href={l.url} target="_blank" rel="noopener noreferrer" className="text-sm leading-snug hover:text-accent">{l.title}</a>
                    <div className="mt-0.5 text-xs text-muted">{l.sourceName} · {timeAgo(l.publishedAt)}</div>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {developing.length > 0 && (
            <section className="rounded-2xl border border-line bg-card p-4">
              <h4 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-500" />Developing</h4>
              <div className="divide-y divide-line">{developing.map((s, i) => <StoryCard key={s.id} s={s} variant="compact" pos={i} tab="developing" />)}</div>
            </section>
          )}
          {popular.length > 0 && (
            <section className="rounded-2xl border border-line bg-card p-4">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted">Most read today</h4>
              <div className="divide-y divide-line">{popular.map((s, i) => <StoryCard key={s.id} s={s} variant="compact" pos={i} tab="popular" />)}</div>
            </section>
          )}
          <section className="rounded-2xl border border-line p-4 text-xs leading-relaxed text-muted">
            <b className="text-fg">How Khabar works.</b> We check 17 newsroom feeds, Google News (hundreds of outlets), 14 X accounts, Reddit, Hacker News and Bluesky every 10 minutes. Reports about the same event are merged into one story and summarised by AI. The verification meter counts independent outlets. Every claim links to its source.
            <div className="mt-2"><Link href="/ask" className="text-accent hover:underline">Ask the news →</Link></div>
          </section>
        </aside>
      </div>
    </main>
  );
}
