import { ensureSchema, sql } from "./db";

export type Range = "24h" | "7d" | "30d";
const INTERVAL: Record<Range, string> = { "24h": "24 hours", "7d": "7 days", "30d": "30 days" };

export async function dashboard(range: Range) {
  await ensureSchema();
  const iv = INTERVAL[range];
  const since = sql`now() - ${iv}::interval`;
  const bucket = range === "24h" ? "hour" : "day";

  const [kpi] = await sql<Record<string, number>[]>`
    with e as (select * from events where ts > ${since}),
    sess as (
      select session_id, min(ts) s, max(ts) t, count(*) filter (where type in ('page_view','story_view')) views,
        count(*) filter (where type = 'story_open' or type = 'story_view') opens, coalesce(sum(value) filter (where type = 'dwell'), 0) dwell
      from e group by session_id)
    select
      (select count(distinct visitor_id) from e)::int as visitors,
      (select count(distinct visitor_id) from e where visitor_id in (select visitor_id from events where ts <= ${since}))::int as returning,
      (select count(*) from sess)::int as sessions,
      (select count(*) from e where type in ('page_view','story_view'))::int as pageviews,
      (select count(*) from e where type = 'story_view')::int as story_views,
      (select count(*) from e where type = 'story_open')::int as story_opens,
      (select count(*) from e where type = 'source_click')::int as source_clicks,
      (select count(*) from e where type = 'ask')::int as asks,
      (select count(*) from e where type = 'search')::int as searches,
      (select coalesce(round(avg(greatest(dwell, extract(epoch from (t - s))))), 0) from sess)::int as avg_session_sec,
      (select coalesce(round(avg(value)), 0) from e where type = 'dwell' and cluster_id is not null)::int as avg_story_dwell_sec,
      (select coalesce(round(100.0 * count(*) filter (where views <= 1 and opens = 0) / nullif(count(*), 0)), 0) from sess)::int as bounce_pct,
      (select coalesce(round(avg((meta->>'scroll')::int)), 0) from e where type = 'dwell' and cluster_id is not null and meta ? 'scroll')::int as avg_scroll_pct,
      (select count(distinct visitor_id) from events where ts > now() - interval '5 minutes')::int as live_now`;

  const series = await sql<{ t: Date; visitors: number; views: number; clicks: number }[]>`
    select date_trunc(${bucket}, ts) t, count(distinct visitor_id)::int visitors,
      count(*) filter (where type in ('page_view','story_view'))::int views, count(*) filter (where type = 'source_click')::int clicks
    from events where ts > ${since} group by 1 order by 1`;

  const topStories = await sql<{ id: number; headline: string; category: string; readers: number; views: number; avg_dwell: number; clicks: number }[]>`
    select c.id::int, c.headline, c.category,
      count(distinct e.visitor_id) filter (where e.type in ('story_view','story_open'))::int readers,
      count(*) filter (where e.type = 'story_view')::int views,
      coalesce(round(avg(e.value) filter (where e.type = 'dwell')), 0)::int avg_dwell,
      count(*) filter (where e.type = 'source_click')::int clicks
    from events e join clusters c on c.id = e.cluster_id
    where e.ts > ${since} group by c.id order by readers desc, views desc limit 15`;

  const group = (col: string, where = sql``, limit = 10) => sql<{ k: string; n: number }[]>`
    select coalesce(${sql(col)}::text, 'unknown') k, count(distinct visitor_id)::int n from events where ts > ${since} ${where}
    group by 1 order by 2 desc limit ${limit}`;

  const [sources, tabs, searches, asks, countries, cities, devices, referrers, feedback, categories] = await Promise.all([
    sql<{ k: string; n: number }[]>`select target k, count(*)::int n from events where ts > ${since} and type = 'source_click' group by 1 order by 2 desc limit 12`,
    sql<{ k: string; n: number }[]>`select target k, count(*)::int n from events where ts > ${since} and type = 'tab_view' group by 1 order by 2 desc limit 12`,
    sql<{ k: string; n: number }[]>`select lower(target) k, count(*)::int n from events where ts > ${since} and type = 'search' group by 1 order by 2 desc limit 10`,
    sql<{ k: string; ts: Date }[]>`select target k, max(ts) ts from events where ts > ${since} and type = 'ask' group by 1 order by 2 desc limit 10`,
    group("country"),
    group("city"),
    group("device"),
    group("referrer", sql`and referrer is not null`),
    sql<{ k: string; n: number }[]>`select replace(type, 'feedback_', '') || ': ' || coalesce(target, '') k, count(*)::int n from events where ts > ${since} and type like 'feedback_%' group by 1 order by 2 desc limit 10`,
    sql<{ k: string; n: number }[]>`select c.category k, count(*)::int n from events e join clusters c on c.id = e.cluster_id where e.ts > ${since} and e.type = 'story_view' group by 1 order by 2 desc`,
  ]);

  const runs = await sql<{ id: number; started_at: Date; finished_at: Date | null; trigger: string; ok: boolean | null; stats: Record<string, unknown>; errors: string[] }[]>`
    select id::int, started_at, finished_at, trigger, ok, stats, errors from ingest_runs order by id desc limit 25`;
  const [content] = await sql<Record<string, number>[]>`
    select (select count(*) from clusters where last_updated > now() - interval '24 hours')::int stories_24h,
      (select count(*) from items where fetched_at > now() - interval '24 hours')::int items_24h,
      (select count(*) from items where fetched_at > now() - interval '24 hours' and source_kind = 'x')::int x_items_24h,
      (select coalesce(round(avg(item_count)::numeric, 1), 0) from clusters where last_updated > now() - interval '24 hours' and item_count > 1)::float avg_items_per_multi,
      (select count(*) from clusters where last_updated > now() - interval '24 hours' and item_count > 1)::int merged_24h,
      (select count(*) from clusters where last_updated > now() - interval '24 hours' and summarized_at is not null)::int summarized_24h,
      (select count(*) from ingest_runs where started_at > now() - interval '24 hours')::int runs_24h,
      (select count(*) from ingest_runs where started_at > now() - interval '24 hours' and ok)::int ok_runs_24h,
      (select coalesce(sum((stats->>'llm_calls')::int), 0) from ingest_runs where started_at > now() - interval '24 hours')::int llm_calls_24h`;

  return { kpi, series, topStories, sources, tabs, searches, asks, countries, cities, devices, referrers, feedback, categories, runs, content };
}
