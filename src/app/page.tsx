import Link from "next/link";
import { Suspense } from "react";
import { after } from "next/server";
import { Feed } from "@/components/Feed";
import { SectionNav } from "@/components/SectionNav";
import { Listen } from "@/components/Listen";
import { serverT } from "@/lib/i18n-server";
import { Tracker } from "@/components/Tracker";
import { StoryCard } from "@/components/StoryCard";
import { Hero } from "@/components/Hero";
import { Rail } from "@/components/Rail";
import { ThemeSync } from "@/components/ThemeSync";
import { Scores, TodayBand, TodayMini, TodaySkeleton } from "@/components/TodayBand";
import { TranslationSeed } from "@/components/Translated";
import { cachedCardTranslations } from "@/lib/translate";
import { getFeed, getFeedDb, lastIngest, type StoryCard as S } from "@/lib/queries";
import { geoFromHeaders, IN_STATES } from "@/lib/geo";
import { savedPlace } from "@/lib/loc";
import { NearPrompt } from "@/components/NearPrompt";
import { UpdatedAgo } from "@/components/UpdatedAgo";
import { isStale, runIngest } from "@/lib/ingest";
import { localHeadlines } from "@/lib/local";
import { TABS } from "@/lib/tabs";
import { RAIL_ORDER } from "@/lib/theme";
import { ensureSchema, sql } from "@/lib/db";
import { sharedCached } from "@/lib/cache";
import { dbDown, guard } from "@/lib/fallback";
import { timeAgo } from "@/lib/text";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

async function mostRead(): Promise<S[]> {
  return guard(
    () => sharedCached(["mostRead"], 180, ["khabar-feed"], async () => {
      await ensureSchema();
      const rows = await sql<{ cluster_id: string }[]>`select cluster_id from events where type in ('story_view','source_click') and cluster_id is not null and ts > now() - interval '24 hours' group by cluster_id order by count(distinct visitor_id) desc limit 5`;
      return rows.length ? getFeedDb({ ids: rows.map((r) => Number(r.cluster_id)), limit: 5 }) : [];
    }),
    () => [],
  );
}

async function developingStories(): Promise<S[]> {
  return guard(
    () => sharedCached(["developing"], 90, ["khabar-feed"], async () => {
      await ensureSchema();
      const rows = await sql<{ id: number }[]>`select id::int from clusters where last_updated > now() - interval '6 hours' and source_count <= 1 and (x_count + source_count) >= 1 order by last_updated desc limit 6`;
      return rows.length ? getFeedDb({ ids: rows.map((x) => x.id), limit: 6 }) : [];
    }),
    () => [],
  );
}

function SideBox({ title, children, dot }: { title: string; children: React.ReactNode; dot?: string }) {
  return (
    <section className="rounded-[24px] bg-[var(--s1)] p-5">
      <h2 className="flex items-center gap-2 font-mono text-[10px] font-semibold uppercase tracking-[.2em] text-muted">
        {dot && <span className={`h-1.5 w-1.5 animate-pulse rounded-full ${dot}`} />}{title}
      </h2>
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
  try { if (!dbDown() && await isStale(20)) after(() => runIngest("lazy").catch(() => {})); } catch {}

  // A place the reader saved (GPS or search) wins over the network guess, which is often the ISP's city.
  const saved = await savedPlace();
  const ipGeo = await geoFromHeaders();
  const geo = saved ? { country: saved.cc || null, region: null, city: saved.name } : ipGeo;
  const state = saved ? (saved.region?.split(",")[0].trim() || null) : ipGeo.country === "IN" && ipGeo.region ? IN_STATES[ipGeo.region] ?? null : null;
  let stories: S[] = [];
  let pool: S[] = [];
  let local: Awaited<ReturnType<typeof localHeadlines>> = [];
  if (isFront) {
    // One cached fetch serves both the top feed (first 60) and the per-section rails (pool of 220).
    pool = await getFeed({ limit: 220 });
    stories = pool.slice(0, 60);
  } else if (q) {
    stories = await getFeed({ q, limit: 50 });
  } else if (tab === "Near you") {
    const place = geo.city || state;
    if (place) {
      const [a, b, l] = await Promise.all([getFeed({ location: place, limit: 20 }), state && state !== place ? getFeed({ location: state, limit: 20 }) : Promise.resolve([]), localHeadlines(place).catch(() => [])]);
      const ids = new Set<number>();
      stories = [...a, ...b].filter((s) => (ids.has(s.id) ? false : (ids.add(s.id), true)));
      local = l;
    }
    if (!stories.length) stories = await getFeed({ category: "India", limit: 30 });
  } else {
    stories = await getFeed({ category: tab === "For you" ? undefined : tab, limit: tab === "For you" ? 100 : 60 });
  }

  const [run, popular, developing] = await Promise.all([
    lastIngest(),
    mostRead(),
    developingStories(),
  ]);

  // Front page: hero = top stories (prefer ones with a photo), rails = per-section, feed = the rest.
  let hero: S[] = [];
  const rails: { cat: string; list: S[] }[] = [];
  if (isFront) {
    const top = stories.slice(0, 14);
    // real photos first, then Wikimedia images, then AI illustrations, then none
    const rank = (s: S) => (!s.image ? 3 : s.image.includes("image.pollinations.ai") ? 2 : s.image.includes("upload.wikimedia.org") ? 1 : 0);
    hero = [...top].sort((a, b) => rank(a) - rank(b)).slice(0, 5);
    const used = new Set(hero.map((s) => s.id));
    for (const cat of RAIL_ORDER) {
      const list = pool.filter((s) => s.category === cat && !used.has(s.id)).slice(0, 10);
      if (list.length >= 3) { rails.push({ cat, list }); list.slice(0, 4).forEach((s) => used.add(s.id)); }
    }
    stories = stories.filter((s) => !hero.some((h) => h.id === s.id));
  }
  const { t, lang } = await serverT();
  // Translations already made for these stories are rendered straight into the page (no flash of English).
  const onPage = [...hero, ...rails.flatMap((r) => r.list.slice(0, 5)), ...stories, ...developing, ...popular].map((s) => s.id);
  const seed = lang.code === "en" ? {} : await cachedCardTranslations([...new Set(onPage)], lang.code).catch(() => ({}));
  const briefing = isFront ? [...hero, ...rails.map((r) => r.list[0])].filter(Boolean).slice(0, 8).map((s, k) => `${k + 1}. ${s.headline}. ${s.summary?.tldr ?? ""}`) : [];

  return (
    <TranslationSeed lang={lang.code} data={seed}>
    <div className="mx-auto grid max-w-[1440px] gap-6 px-4 pb-28 pt-4 lg:grid-cols-[200px_minmax(0,1fr)] lg:gap-8">
      <aside className="lg:sticky lg:top-[84px] lg:max-h-[calc(100dvh-100px)] lg:self-start lg:overflow-y-auto">
        <SectionNav active={q ? "" : tab} />
      </aside>
    <main id="main" tabIndex={-1} className="min-w-0 space-y-12 outline-none">
      <Tracker />
      <ThemeSync cat={isFront ? hero[0]?.category ?? null : tab} />

      {isFront && (
        <>
          <Suspense fallback={<TodaySkeleton />}>
            <TodayBand lang={lang.code} />
          </Suspense>
          <section aria-labelledby="top-h" className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div><h2 id="top-h" className="display text-3xl md:text-4xl">{t("tab.Top")}</h2><UpdatedAgo at={run?.finished_at ? new Date(run.finished_at).toISOString() : null} className="mt-1" /></div>
              <Listen parts={briefing} label={t("briefing")} />
            </div>
            <Hero stories={hero} />
          </section>
          <Suspense fallback={<div className="skeleton h-36 rounded-3xl" />}>
            <Scores />
          </Suspense>
        </>
      )}

      {!isFront && (
        <Suspense fallback={<div className="skeleton h-14 rounded-[24px]" />}>
          <TodayMini label={t("todayAndWeather")} lang={lang.code} />
        </Suspense>
      )}

      {!isFront && !q && (
        <section className="rise relative overflow-hidden rounded-[32px] bg-[var(--s1)] p-7 md:p-10">
          <p className="font-mono text-[10px] uppercase tracking-[.25em] text-muted">{t("sections")}</p>
          <h1 className="display mt-2 text-[clamp(40px,6vw,80px)] leading-[1.02]">
            {tab === "Near you" && (geo.city || state) ? <>{t("tab.Near you")} · <em className="kw">{geo.city || state}</em></> : <em className="kw">{t(`tab.${tab}`)}</em>}
          </h1>
          <p className="mt-3 flex max-w-xl flex-wrap items-center gap-3 text-fg/70">{stories.length} {t("stories")} <UpdatedAgo at={run?.finished_at ? new Date(run.finished_at).toISOString() : null} /></p>
          {tab === "Near you" && <div className="mt-4"><NearPrompt place={geo.city || state} approximate={!saved} /></div>}
        </section>
      )}

      {isFront && rails.length > 0 && (
        <div className="space-y-14">
          {rails.map((r) => <Rail key={r.cat} category={r.cat} stories={r.list} />)}
        </div>
      )}

      <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_300px]">
        <section aria-labelledby="feed-h">
          <h2 id="feed-h" className={isFront ? "display mb-5 text-[32px]" : "sr-only"}>{t("fullFeed")}<span className="ml-3 align-middle font-sans text-xs text-muted">{t("rankedBy")}</span></h2>
          <Feed initial={stories} tab={tab} q={q} city={geo.city || state} updatedAt={run?.finished_at ? new Date(run.finished_at).toISOString() : null} />
        </section>
        <aside aria-label={t("mostRead")} className="space-y-5 xl:sticky xl:top-[84px] xl:self-start">
          {local.length > 0 && (
            <SideBox title={`${t("tab.Near you")} · ${geo.city || state}`}>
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
            <SideBox title={t("developing")} dot="bg-accent">
              <div className="divide-y divide-line">{developing.map((s, i) => <StoryCard key={s.id} s={s} variant="compact" pos={i} tab="developing" />)}</div>
            </SideBox>
          )}
          {popular.length > 0 && (
            <SideBox title={t("mostRead")}>
              <div className="divide-y divide-line">{popular.map((s, i) => <StoryCard key={s.id} s={s} variant="compact" pos={i} tab="popular" />)}</div>
            </SideBox>
          )}
          <section className="rounded-[24px] bg-[var(--s1)] p-5 text-xs leading-relaxed text-muted">
            <h2 className="display text-xl text-fg">{t("howWorks")}</h2>
            <p className="mt-2">{t("howWorksBody")}</p>
            <Link href="/ask" className="mt-3 inline-block font-semibold text-accent hover:underline">{t("askTheNews")} →</Link>
          </section>
        </aside>
      </div>
    </main>
    </div>
    </TranslationSeed>
  );
}
