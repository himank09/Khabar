import { ensureSchema, sql } from "./db";
import { sharedCached } from "./cache";
import type { StorySummary } from "./types";
import { fallbackFeed, fallbackStory, guard } from "./fallback";

export interface StoryCard {
  id: number;
  headline: string;
  punchy_headline: string | null;
  emphasis: string | null;
  original_headline: string;
  summary: StorySummary | null;
  category: string;
  importance: number;
  location: string | null;
  tags: string[];
  first_seen: string;
  last_updated: string;
  item_count: number;
  source_count: number;
  x_count: number;
  social_count: number;
  credibility: number;
  trust?: import("./trust/engine").TrustResult | null;
  image: string | null;
  score: number;
  sources: { name: string; domain: string; kind: string }[];
  snippet: string;
}

export interface StoryItem {
  id: number; url: string; title: string; snippet: string; source_name: string; source_domain: string; source_kind: string;
  author: string | null; image: string | null; published_at: string; engagement: number;
}

const RANK = sql`(c.importance + 1.6 * ln(1 + c.source_count) + 0.5 * ln(1 + c.x_count + c.social_count) + 0.4 * least(c.credibility, 4))
  / power(extract(epoch from (now() - c.last_updated)) / 3600 * 0.6 + extract(epoch from (now() - c.first_seen)) / 3600 * 0.4 + 2, 1.3)`;

type FeedOpts = { category?: string; q?: string; limit?: number; ids?: number[]; location?: string; full?: boolean };

/** Feed from Postgres; if the database is unreachable, the same shape built live from RSS (see fallback.ts). */
export async function getFeed(opts: FeedOpts = {}): Promise<StoryCard[]> {
  if (opts.ids?.some((id) => id >= 9_000_000_000)) return fallbackFeed(opts);
  const cacheable = !opts.q && !opts.location && !opts.ids && !opts.full;
  const loader = cacheable
    ? () => sharedCached(
        ["feed", opts.category || "Top", String(opts.limit ?? 60)],
        90,
        ["khabar-feed"],
        () => getFeedDb(opts),
        { cacheEmptyArray: false },
      )
    : () => getFeedDb(opts);
  const rows = await guard(loader, () => fallbackFeed(opts));
  // A fresh, still-empty database (first ingest not finished) should not show an empty front page.
  if (!rows.length && !opts.ids && !opts.q && !opts.location) return fallbackFeed(opts);
  return rows;
}

export async function getFeedDb(opts: FeedOpts): Promise<StoryCard[]> {
  await ensureSchema();
  const { category, q, limit = 60, ids, location, full = false } = opts;
  const cat = category && category !== "Top" ? category : null;
  const like = q ? `%${q.replace(/[%_]/g, "")}%` : null;
  const loc = location ? `%${location}%` : null;
  // Feed cards only render summary.tldr and trust.{label,score,confidence,headline}; skip heavy arrays unless full=true.
  const summaryCol = full
    ? sql`c.summary`
    : sql`case when c.summary is not null then jsonb_build_object('tldr', coalesce(c.summary->>'tldr', ''), 'what_we_know', '[]'::jsonb, 'unclear', '[]'::jsonb, 'why_it_matters', '', 'eli5', '') else null end as summary`;
  const trustCol = full
    ? sql`c.trust`
    : sql`case when c.trust is not null then jsonb_build_object('label', c.trust->'label', 'score', c.trust->'score', 'confidence', c.trust->'confidence', 'headline', c.trust->'headline', 'signals', '[]'::jsonb, 'independent_groups', '[]'::jsonb, 'computed_at', c.trust->'computed_at', 'version', c.trust->'version') else null end as trust`;

  const rows = await sql<StoryCard[]>`
    select c.id::int, c.headline, c.punchy_headline, c.emphasis, c.original_headline, ${summaryCol}, c.category, c.importance, c.location, c.tags,
      c.first_seen, c.last_updated, c.item_count, c.source_count, c.x_count, c.social_count, c.credibility, ${trustCol}, c.image,
      ${RANK} as score,
      (select coalesce(json_agg(s), '[]') from (
          select distinct on (i.source_name) i.source_name as name, i.source_domain as domain, i.source_kind as kind
          from items i where i.cluster_id = c.id order by i.source_name, i.published_at) s) as sources,
      (select i.snippet from items i where i.cluster_id = c.id and i.snippet <> '' order by (i.source_kind in ('rss')) desc, i.published_at limit 1) as snippet
    from clusters c
    where c.last_updated > now() - interval '48 hours'
      ${ids ? sql`and c.id = any(${ids})` : sql`and (c.source_count >= 1 or c.x_count >= 1 or c.social_count >= 2)`}
      ${cat ? sql`and c.category = ${cat}` : sql``}
      ${like ? sql`and (c.headline ilike ${like} or c.original_headline ilike ${like} or c.summary::text ilike ${like} or array_to_string(c.tags, ' ') ilike ${like})` : sql``}
      ${loc ? sql`and (c.location ilike ${loc} or c.headline ilike ${loc} or c.summary::text ilike ${loc})` : sql``}
      ${!cat && !like && !ids && !loc ? sql`and c.importance >= 2` : sql``}
    order by score desc
    limit ${limit}`;
  return rows.map((r) => ({ ...r, score: Number(r.score), first_seen: new Date(r.first_seen).toISOString(), last_updated: new Date(r.last_updated).toISOString() }));
}

/** Lightweight ranked cluster IDs only (used by browser polling and translation warming). */
export async function getFeedIds(opts: Omit<FeedOpts, "ids" | "full"> = {}): Promise<number[]> {
  const { category, q, limit = 20, location } = opts;
  const cacheable = !q && !location;
  const loader = cacheable
    ? () => sharedCached(["feedIds", category || "Top", String(limit)], 90, ["khabar-feed"], () => getFeedIdsDb(opts), { cacheEmptyArray: false })
    : () => getFeedIdsDb(opts);
  return guard(loader, async () => (await fallbackFeed({ category, q, limit, location })).map((s) => s.id));
}

async function getFeedIdsDb(opts: Omit<FeedOpts, "ids" | "full">): Promise<number[]> {
  await ensureSchema();
  const { category, q, limit = 20, location } = opts;
  const cat = category && category !== "Top" ? category : null;
  const like = q ? `%${q.replace(/[%_]/g, "")}%` : null;
  const loc = location ? `%${location}%` : null;
  const rows = await sql<{ id: number }[]>`
    select c.id::int
    from clusters c
    where c.last_updated > now() - interval '48 hours'
      and (c.source_count >= 1 or c.x_count >= 1 or c.social_count >= 2)
      ${cat ? sql`and c.category = ${cat}` : sql``}
      ${like ? sql`and (c.headline ilike ${like} or c.original_headline ilike ${like} or c.summary::text ilike ${like} or array_to_string(c.tags, ' ') ilike ${like})` : sql``}
      ${loc ? sql`and (c.location ilike ${loc} or c.headline ilike ${loc} or c.summary::text ilike ${loc})` : sql``}
      ${!cat && !like && !loc ? sql`and c.importance >= 2` : sql``}
    order by ${RANK} desc
    limit ${limit}`;
  return rows.map((r) => r.id);
}

export async function getStory(id: number) {
  if (id >= 9_000_000_000) return fallbackStory(id);
  return guard(
    () => sharedCached(["story", String(id)], 120, ["khabar-feed"], () => getStoryDb(id)),
    () => fallbackStory(id),
  );
}

async function getStoryDb(id: number) {
  await ensureSchema();
  const [cluster] = await getFeedDb({ ids: [id], limit: 1, full: true });
  if (!cluster) return null;
  const items = await sql<StoryItem[]>`
    select id::int, url, title, snippet, source_name, source_domain, source_kind, author, image, published_at, engagement
    from items where cluster_id = ${id} order by published_at asc`;
  return { cluster, items: items.map((i) => ({ ...i, published_at: new Date(i.published_at).toISOString() })) };
}

export async function getRelated(id: number, tags: string[], category: string): Promise<StoryCard[]> {
  if (id >= 9_000_000_000) return getFeed({ category, limit: 5 }).then((r) => r.filter((x) => x.id !== id).slice(0, 4));
  return guard(
    () => sharedCached(["related", String(id), category, tags.join(",")], 180, ["khabar-feed"], () => getRelatedDb(id, tags, category)),
    () => [],
  );
}

async function getRelatedDb(id: number, tags: string[], category: string) {
  await ensureSchema();
  if (!tags.length) return getFeedDb({ category, limit: 5 }).then((r) => r.filter((x) => x.id !== id).slice(0, 4));
  const rows = await sql<{ id: number }[]>`select id::int from clusters where id <> ${id} and tags && ${tags} and last_updated > now() - interval '72 hours' order by last_updated desc limit 4`;
  if (!rows.length) return getFeedDb({ category, limit: 5 }).then((r) => r.filter((x) => x.id !== id).slice(0, 4));
  return getFeedDb({ ids: rows.map((r) => r.id), limit: 4 });
}

export async function lastIngest(): Promise<{ finished_at: Date | string | null; stats: Record<string, unknown> } | null> {
  return guard(
    () => sharedCached(["lastIngest"], 90, ["khabar-feed"], async () => {
      await ensureSchema();
      const [r] = await sql<{ finished_at: Date | null; stats: Record<string, unknown> }[]>`select finished_at, stats from ingest_runs where ok order by id desc limit 1`;
      return r ? { finished_at: r.finished_at ? new Date(r.finished_at).toISOString() : null, stats: r.stats } : null;
    }),
    () => null,
  );
}
