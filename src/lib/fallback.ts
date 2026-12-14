import { fetchRss } from "./fetchers/rss";
import { RSS_SOURCES, credibilityFor } from "./sources";
import { jaccard, tokens } from "./text";
import type { RawItem } from "./types";
import type { StoryCard, StoryItem } from "./queries";

/**
 * Database-free mode. If Postgres is unreachable (quota, outage, cold start failure), the site still opens:
 * stories are built straight from the publishers' RSS feeds, deduplicated by headline overlap, and kept in
 * memory for a few minutes. Every DB call goes through `guard`, which also trips a short circuit breaker so
 * a dead database costs one failed query per minute instead of one per component.
 */

declare global {
  var __khabarDbDownUntil: number | undefined;
  var __khabarFallback: { at: number; stories: FbStory[] } | undefined;
  var __khabarFallbackLoading: Promise<FbStory[]> | undefined;
}

const DOWN_MS = 60e3;

export function dbDown() {
  return (globalThis.__khabarDbDownUntil ?? 0) > Date.now();
}

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("db timeout")), ms);
    p.then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); });
  });
}

/** Run a DB read; on failure (or while the DB is known to be down) return the fallback instead of throwing. */
export async function guard<T>(fn: () => Promise<T>, fallback: () => T | Promise<T>, ms = 8000): Promise<T> {
  if (dbDown()) return fallback();
  try {
    return await withTimeout(fn(), ms);
  } catch (e) {
    globalThis.__khabarDbDownUntil = Date.now() + DOWN_MS;
    console.error("[khabar] database unavailable, serving live RSS fallback:", (e as Error)?.message);
    return fallback();
  }
}

interface FbStory { card: StoryCard; items: StoryItem[] }

const FEEDS = ["gn-top", "gn-nation", "gn-world", "gn-business", "gn-tech", "gn-sports", "gn-ent", "gn-science", "gn-health",
  "thehindu", "thehindu-intl", "ie", "ndtv", "ht", "mint", "bbc-world", "bbc-asia", "aljazeera", "guardian", "verge", "techcrunch", "cricinfo"];

function hashId(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  // Far above real cluster ids, so the two never collide.
  return 9_000_000_000 + ((h >>> 0) % 900_000_000);
}

function build(raw: RawItem[]): FbStory[] {
  const now = Date.now();
  const fresh = raw.filter((r) => now - r.publishedAt.getTime() < 36 * 3600e3);
  fresh.sort((a, b) => b.publishedAt.getTime() - a.publishedAt.getTime());
  const groups: { toks: string[]; items: RawItem[] }[] = [];
  for (const r of fresh) {
    const t = tokens(r.title);
    const g = groups.find((x) => jaccard(x.toks, t) >= 0.38);
    if (g) { if (!g.items.some((i) => i.url === r.url)) g.items.push(r); }
    else groups.push({ toks: t, items: [r] });
  }
  return groups.map((g) => {
    const lead = g.items.find((i) => i.sourceKind === "rss" && i.snippet) ?? g.items[0];
    const names = [...new Map(g.items.map((i) => [i.sourceName, i])).values()];
    const first = Math.min(...g.items.map((i) => i.publishedAt.getTime()));
    const last = Math.max(...g.items.map((i) => i.publishedAt.getTime()));
    const cred = names.reduce((s, i) => s + credibilityFor(i.sourceDomain || i.sourceName), 0);
    const ageH = (now - last) / 3600e3;
    const editorial = Math.max(...g.items.map((i) => i.engagement ?? 0));
    const score = (4 + 2 * Math.log(1 + names.length) + 0.4 * Math.min(cred, 4) + editorial / 5) / Math.pow(ageH + 3, 0.9);
    const id = hashId(g.items.map((i) => i.url).sort()[0]);
    const card: StoryCard = {
      id,
      headline: lead.title,
      punchy_headline: null,
      emphasis: null,
      original_headline: lead.title,
      summary: null,
      category: g.items.find((i) => i.hint)?.hint ?? "India",
      importance: 4,
      location: null,
      tags: [],
      first_seen: new Date(first).toISOString(),
      last_updated: new Date(last).toISOString(),
      item_count: g.items.length,
      source_count: names.length,
      x_count: 0,
      social_count: 0,
      credibility: cred,
      trust: null,
      image: g.items.find((i) => i.image)?.image ?? null,
      score,
      sources: names.map((i) => ({ name: i.sourceName, domain: i.sourceDomain, kind: i.sourceKind })),
      snippet: lead.snippet,
    };
    const items: StoryItem[] = g.items.map((i, k) => ({
      id: id * 100 + k, url: i.url, title: i.title, snippet: i.snippet, source_name: i.sourceName, source_domain: i.sourceDomain,
      source_kind: i.sourceKind, author: i.author ?? null, image: i.image ?? null, published_at: i.publishedAt.toISOString(), engagement: 0,
    }));
    return { card, items };
  }).sort((a, b) => b.card.score - a.card.score);
}

async function load(): Promise<FbStory[]> {
  const srcs = RSS_SOURCES.filter((s) => FEEDS.includes(s.id));
  const res = await Promise.allSettled(srcs.map((s) => fetchRss(s)));
  // Google News lists are editorially ranked: their top entries are the day's big stories.
  const raw = res.flatMap((r, k) => (r.status === "fulfilled" ? r.value.map((it, pos) => ({ ...it, engagement: srcs[k].id === "gn-top" ? Math.max(0, 30 - pos) : srcs[k].kind === "gnews" ? Math.max(0, 15 - pos) : 0 })) : []));
  return build(raw);
}

export async function fallbackStories(): Promise<FbStory[]> {
  const c = globalThis.__khabarFallback;
  if (c && Date.now() - c.at < 8 * 60e3 && c.stories.length) return c.stories;
  if (!globalThis.__khabarFallbackLoading) {
    globalThis.__khabarFallbackLoading = load()
      .then((stories) => { if (stories.length) globalThis.__khabarFallback = { at: Date.now(), stories }; return stories.length ? stories : c?.stories ?? []; })
      .catch(() => c?.stories ?? [])
      .finally(() => { globalThis.__khabarFallbackLoading = undefined; });
  }
  return globalThis.__khabarFallbackLoading;
}

export async function fallbackFeed(opts: { category?: string; q?: string; limit?: number; ids?: number[]; location?: string }): Promise<StoryCard[]> {
  const all = (await fallbackStories()).map((s) => s.card);
  const { category, q, limit = 60, ids, location } = opts;
  const cat = category && category !== "Top" ? category : null;
  let out = all;
  if (ids) out = out.filter((s) => ids.includes(s.id));
  if (cat) out = out.filter((s) => s.category === cat);
  const needle = (q || location || "").toLowerCase();
  if (needle) out = out.filter((s) => `${s.headline} ${s.snippet}`.toLowerCase().includes(needle));
  return out.slice(0, limit);
}

export async function fallbackStory(id: number) {
  const s = (await fallbackStories()).find((x) => x.card.id === id);
  return s ? { cluster: s.card, items: s.items } : null;
}
