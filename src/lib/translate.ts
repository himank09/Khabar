import { ensureSchema, sql } from "./db";
import { memGet, memSet } from "./cache";
import { dbDown } from "./fallback";
import { generate, hasLLM, parseJsonLoose } from "./llm";
import { langOf } from "./i18n";
import type { StorySummary } from "./types";

export interface StoryTranslation { headline?: string; emphasis?: string | null; tldr?: string | null; summary?: StorySummary | null; titles?: Record<string, string> }

type Row = { id: number; headline: string; punchy_headline: string | null; emphasis: string | null; summary: StorySummary | null; summarized_count: number; snippet: string | null };

async function load(ids: number[]) {
  return sql<Row[]>`select c.id::int, c.headline, c.punchy_headline, c.emphasis, c.summary, c.summarized_count,
    (select i.snippet from items i where i.cluster_id = c.id and i.snippet <> '' order by (i.source_kind in ('rss')) desc, i.published_at limit 1) as snippet
    from clusters c where c.id = any(${ids})`;
}

async function cachedRows(ids: number[], lang: string) {
  return sql<{ cluster_id: number; summarized_count: number; data: StoryTranslation }[]>`
    select cluster_id::int, summarized_count, data from translations where lang = ${lang} and cluster_id = any(${ids})`;
}

async function save(id: number, lang: string, count: number, data: StoryTranslation) {
  await sql`insert into translations (cluster_id, lang, summarized_count, data) values (${id}, ${lang}, ${count}, ${sql.json(data as never)})
    on conflict (cluster_id, lang) do update set summarized_count = excluded.summarized_count,
      data = case when translations.summarized_count = excluded.summarized_count then translations.data || excluded.data else excluded.data end, updated_at = now()`;
  memSet(`trcard:${lang}:${id}`, data);
}

/** Translations already in the database (no LLM call): used to server-render a page in the reader's language. */
export async function cachedCardTranslations(ids: number[], code: string): Promise<Record<number, StoryTranslation>> {
  const lang = langOf(code);
  if (lang.code === "en" || !ids.length) return {};
  const out: Record<number, StoryTranslation> = {};
  const missing: number[] = [];
  for (const id of ids) {
    const hit = memGet<StoryTranslation | null>(`trcard:${lang.code}:${id}`, 5 * 60e3);
    if (hit !== undefined) {
      if (hit) out[id] = hit;
    } else {
      missing.push(id);
    }
  }
  if (!missing.length || dbDown()) return out;
  await ensureSchema();
  const rows = await sql<{ cluster_id: number; data: StoryTranslation }[]>`
    select t.cluster_id::int, t.data from translations t join clusters c on c.id = t.cluster_id
    where t.lang = ${lang.code} and t.cluster_id = any(${missing}) and t.summarized_count = c.summarized_count and t.data ? 'headline'`;
  const found = new Set<number>();
  for (const r of rows) {
    out[r.cluster_id] = r.data;
    found.add(r.cluster_id);
    memSet(`trcard:${lang.code}:${r.cluster_id}`, r.data);
  }
  // Cache misses briefly (1 min via timestamp offset) so repeated page views don't re-query untranslated cards.
  const missAt = Date.now() - 4 * 60e3;
  for (const id of missing) {
    if (!found.has(id)) memSet(`trcard:${lang.code}:${id}`, null, missAt);
  }
  return out;
}

async function translateBatch(todo: Row[], lang: ReturnType<typeof langOf>, out: Record<number, StoryTranslation>) {
  const input = todo.map((r) => ({ id: r.id, headline: r.punchy_headline || r.headline, key: r.emphasis?.split(/[,|]/)[0]?.trim() || null, tldr: r.summary?.tldr ?? (r.snippet ? r.snippet.slice(0, 400) : null) }));
  const raw = await generate(
    `Translate these news cards into ${lang.name} (${lang.native} script). Keep names of people, places and organisations accurate; keep headlines as punchy as the original and the summary neutral. For each card return "headline", "tldr" (null if the input is null) and "key": the translation of the given key word exactly as it appears inside your translated headline (or null). Return a JSON array of {"id","headline","tldr","key"} only.\n\n${JSON.stringify(input)}`,
    { json: true, temperature: 0.1, timeoutMs: 28000 },
  );
  const arr = parseJsonLoose<{ id: number; headline: string; tldr?: string | null; key?: string | null }[]>(raw);
  await Promise.all((Array.isArray(arr) ? arr : []).map(async (t) => {
    const r = todo.find((x) => x.id === Number(t.id));
    if (!r || !t.headline) return;
    const data: StoryTranslation = { headline: t.headline, emphasis: t.key || null, tldr: t.tldr || null };
    out[r.id] = data;
    await save(r.id, lang.code, r.summarized_count, data);
  }));
}

/**
 * Headline + one-line summary for a whole page of stories, in as few LLM calls as possible (batches of 20, in
 * parallel). Cached per (story, language, summary version): each card is translated once, and again only when
 * the story's summary is rewritten.
 */
export async function translateCards(ids: number[], code: string): Promise<Record<number, StoryTranslation>> {
  const lang = langOf(code);
  if (lang.code === "en" || !ids.length) return {};
  await ensureSchema();
  ids = [...new Set(ids)].slice(0, 80);
  const [rows, hits] = await Promise.all([load(ids), cachedRows(ids, lang.code)]);
  const out: Record<number, StoryTranslation> = {};
  const todo: Row[] = [];
  for (const r of rows) {
    const h = hits.find((x) => x.cluster_id === r.id);
    if (h?.data.headline && h.summarized_count === r.summarized_count && (h.data.tldr != null || (!r.summary && !r.snippet))) out[r.id] = h.data;
    else todo.push(r);
  }
  if (todo.length && hasLLM()) {
    const chunks: Row[][] = [];
    for (let i = 0; i < todo.length; i += 20) chunks.push(todo.slice(i, i + 20));
    await Promise.all(chunks.map((c) => translateBatch(c, lang, out).catch(() => undefined)));
  }
  // If the AI was busy, an older headline-only translation is still better than English.
  for (const r of todo) {
    const h = hits.find((x) => x.cluster_id === r.id);
    if (!out[r.id] && h?.data.headline) out[r.id] = { headline: h.data.headline, emphasis: h.data.emphasis };
  }
  return out;
}

/** Headline + full summary of one story. */
export async function translateStory(id: number, code: string): Promise<StoryTranslation | null> {
  return translateStoryInner(id, code);
}

async function translateStoryInner(id: number, code: string): Promise<StoryTranslation | null> {
  const lang = langOf(code);
  if (lang.code === "en") return null;
  await ensureSchema();
  const [[r], [h]] = await Promise.all([load([id]), cachedRows([id], lang.code)]);
  if (!r) return null;
  if (h && h.summarized_count === r.summarized_count && h.data.summary !== undefined && h.data.titles && h.data.headline && (r.summary || !r.snippet || h.data.tldr)) return h.data;
  if (!hasLLM()) return null;
  const items = await sql<{ id: number; title: string }[]>`select id::int, title from items where cluster_id = ${id} and source_kind <> 'x' order by published_at limit 15`;
  const src = { headline: r.punchy_headline || r.headline, key: r.emphasis?.split(/[,|]/)[0]?.trim() || null, summary: r.summary, snippet: r.summary ? undefined : r.snippet?.slice(0, 600), titles: Object.fromEntries(items.map((i) => [String(i.id), i.title])) };
  const raw = await generate(
    `Translate this news story's JSON into ${lang.name} (${lang.native} script). Keep the same keys and structure; translate every string value. Be accurate and neutral; keep names correct. "key" must be the translation of the key word exactly as it appears in your translated headline (or null). "titles" maps report ids to their headlines: translate each value, keep the ids. Return JSON only.\n\n${JSON.stringify(src)}`,
    { json: true, temperature: 0.1, timeoutMs: 25000 },
  );
  const t = parseJsonLoose<{ headline: string; key?: string | null; summary?: StorySummary | null; snippet?: string | null; titles?: Record<string, string> }>(raw);
  if (!t?.headline) return null;
  const data: StoryTranslation = { headline: t.headline, emphasis: t.key || null, summary: t.summary ?? null, tldr: t.summary?.tldr ?? t.snippet ?? null, titles: t.titles ?? {} };
  await save(id, lang.code, r.summarized_count, data);
  return data;
}

/**
 * Short texts (the day's one-liner, "on this day" entries) translated in one call and cached under a key,
 * e.g. per day and language. Returns the originals if translation isn't possible.
 */
export async function translateTexts(texts: string[], code: string, cacheKey: string, ttlMs = 24 * 3600e3, opts: { wait?: boolean } = {}): Promise<string[]> {
  const lang = langOf(code);
  if (lang.code === "en" || !texts.length || !hasLLM()) return texts;
  const { cached } = await import("./cache");
  if (opts.wait === false) {
    // Serve a cached translation from L1 or Postgres if there is one; otherwise show originals and translate in the background.
    const kvKey = `tr:${lang.code}:${cacheKey}`;
    const l1 = memGet<string[]>(kvKey, ttlMs);
    if (l1 && l1.length === texts.length) return l1;
    if (dbDown()) return texts;
    try {
      await ensureSchema();
      const [hit] = await sql<{ value: string[] }[]>`select value from kv_cache where key = ${kvKey}`;
      if (hit?.value?.length === texts.length) {
        memSet(kvKey, hit.value);
        return hit.value;
      }
    } catch {
      return texts;
    }
    const { after } = await import("next/server");
    after(() => translateTexts(texts, code, cacheKey, ttlMs).then(() => undefined).catch(() => undefined));
    return texts;
  }
  const out = await cached<string[]>(`tr:${lang.code}:${cacheKey}`, ttlMs, async () => {
    const raw = await generate(
      `Translate each string in this JSON array into ${lang.name} (${lang.native} script). Keep names, numbers and years accurate. Return a JSON array of the same length, in the same order, and nothing else.\n\n${JSON.stringify(texts)}`,
      { json: true, temperature: 0.1, timeoutMs: 15000 },
    );
    const arr = parseJsonLoose<string[]>(raw);
    return Array.isArray(arr) && arr.length === texts.length && arr.every((s) => typeof s === "string" && s) ? arr : null;
  }).catch(() => null);
  return out ?? texts;
}
