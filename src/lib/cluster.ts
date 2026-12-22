import { sql } from "./db";
import { cosine, jaccard, overlap, tokens } from "./text";
import { credibilityFor } from "./sources";

export interface ActiveCluster {
  id: number;
  centroid: number[] | null;
  n: number;
  sig: string[];
}

const EMBED_SAME = 0.86; // same event
const EMBED_MAYBE = 0.8; // same event if headlines also overlap

/** Similarity between a new item and a cluster. Uses embeddings when both sides have them, otherwise lexical overlap. */
export function similarity(itemTokens: string[], itemEmb: number[] | null, c: ActiveCluster): number {
  const lex = Math.max(jaccard(itemTokens, c.sig) * 1.6, overlap(itemTokens, c.sig) * 0.9);
  const shared = itemTokens.filter((t) => c.sig.includes(t)).length;
  if (itemEmb && c.centroid) {
    const cos = cosine(itemEmb, c.centroid);
    if (cos >= EMBED_SAME) return cos;
    if (cos >= EMBED_MAYBE && shared >= 2 && lex >= 0.35) return EMBED_SAME;
    return cos * 0.9;
  }
  // lexical-only mode: require a few genuinely shared content words
  if (shared < 3) return 0;
  return lex >= 0.5 ? EMBED_SAME : lex * 0.8;
}

export function addToCentroid(c: ActiveCluster, emb: number[] | null) {
  if (!emb) return;
  if (!c.centroid) { c.centroid = emb.slice(); c.n = 1; return; }
  const n = c.n || 1;
  c.centroid = c.centroid.map((v, i) => (v * n + (emb[i] ?? 0)) / (n + 1));
  c.n = n + 1;
}

export function mergeSig(sig: string[], add: string[]): string[] {
  const s = [...sig];
  for (const t of add) if (!s.includes(t)) s.push(t);
  return s.slice(-80);
}

/**
 * Active clusters that could match this batch. Only clusters sharing at least one headline word with a new item
 * (or named by an exact headline match) are pulled from the database, ordered by recency so fresh breaking stories
 * are never evicted by older multi-item clusters.
 */
export async function loadActiveClusters(words: string[], ids: number[] = []): Promise<ActiveCluster[]> {
  if (!words.length && !ids.length) return [];
  const rows = await sql<{ id: string; centroid: number[] | null; item_count: number; token_sig: string }[]>`
    select id, centroid, item_count, token_sig from clusters
    where last_updated > now() - interval '48 hours'
      and (${words.length ? sql`string_to_array(token_sig, ' ') && ${words}::text[]` : sql`false`}
        ${ids.length ? sql`or id = any(${ids})` : sql``})
    order by ${ids.length ? sql`(id = any(${ids})) desc,` : sql``} last_updated desc
    limit 300`;
  return rows.map((r) => ({ id: Number(r.id), centroid: r.centroid, n: r.item_count, sig: r.token_sig ? r.token_sig.split(" ") : [] }));
}

/** Centroids rounded to 3 decimals: cosine delta <0.0005 on 256-d normalized vectors, smaller on the wire. */
export function compact(v: number[] | null): number[] | null {
  return v ? v.map((x) => Math.round(x * 1e3) / 1e3) : null;
}

export async function refreshClusterStats(ids: number[]) {
  if (!ids.length) return;
  // aggregate per cluster in SQL, credibility computed in JS from distinct outlet domains
  const rows = await sql<{ cluster_id: string; domains: string[]; kinds: string[]; item_count: number; first: Date; last: Date; image: string | null; engagement: number }[]>`
    select cluster_id, array_agg(distinct source_domain) as domains, array_agg(source_kind) as kinds,
      count(*)::int as item_count, min(published_at) as first, max(published_at) as last,
      (array_agg(image order by (source_kind in ('rss','gnews')) desc, published_at desc) filter (where image is not null))[1] as image,
      coalesce(sum(engagement),0)::int as engagement
    from items where cluster_id = any(${ids}) group by cluster_id`;
  for (const r of rows) {
    const outlets = r.domains.filter((d) => !["x.com", "reddit.com", "news.ycombinator.com", "bsky.app"].includes(d));
    const xCount = r.kinds.filter((k) => k === "x").length;
    const social = r.kinds.filter((k) => k === "x" || k === "reddit" || k === "hn" || k === "bluesky").length;
    const cred = outlets.map(credibilityFor).sort((a, b) => b - a).slice(0, 5).reduce((a, b) => a + b, 0);
    await sql`update clusters set item_count = ${r.item_count}, source_count = ${outlets.length}, x_count = ${xCount},
      social_count = ${social}, credibility = ${cred}, image = coalesce(${r.image}, image),
      first_seen = least(first_seen, ${r.first}), last_updated = greatest(${r.last}, first_seen)
      where id = ${Number(r.cluster_id)}`;
  }
}

export { tokens };
