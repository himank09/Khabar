import { ensureSchema, sql } from "./db";
import { generate, hasLLM, parseJsonLoose } from "./llm";
import { langOf } from "./i18n";
import type { StorySummary } from "./types";

export interface StoryTranslation { headline?: string; emphasis?: string | null; summary?: StorySummary | null }

type Row = { id: number; headline: string; punchy_headline: string | null; emphasis: string | null; summary: StorySummary | null; summarized_count: number };

async function load(ids: number[]) {
  return sql<Row[]>`select id::int, headline, punchy_headline, emphasis, summary, summarized_count from clusters where id = any(${ids})`;
}

async function cachedRows(ids: number[], lang: string) {
  return sql<{ cluster_id: number; summarized_count: number; data: StoryTranslation }[]>`
    select cluster_id::int, summarized_count, data from translations where lang = ${lang} and cluster_id = any(${ids})`;
}

async function save(id: number, lang: string, count: number, data: StoryTranslation) {
  await sql`insert into translations (cluster_id, lang, summarized_count, data) values (${id}, ${lang}, ${count}, ${sql.json(data as never)})
    on conflict (cluster_id, lang) do update set summarized_count = excluded.summarized_count,
      data = case when translations.summarized_count = excluded.summarized_count then translations.data || excluded.data else excluded.data end, updated_at = now()`;
}

/**
 * Headlines for many stories in one LLM call. Cached per (story, language, summary version), so each
 * headline is translated once and re-translated only when the story's summary is rewritten.
 */
export async function translateHeadlines(ids: number[], code: string): Promise<Record<number, StoryTranslation>> {
  const lang = langOf(code);
  if (lang.code === "en" || !ids.length) return {};
  await ensureSchema();
  ids = [...new Set(ids)].slice(0, 40);
  const [rows, hits] = await Promise.all([load(ids), cachedRows(ids, lang.code)]);
  const out: Record<number, StoryTranslation> = {};
  const todo: Row[] = [];
  for (const r of rows) {
    const h = hits.find((x) => x.cluster_id === r.id);
    if (h?.data.headline && h.summarized_count === r.summarized_count) out[r.id] = h.data;
    else todo.push(r);
  }
  if (todo.length && hasLLM()) {
    const input = todo.map((r) => ({ id: r.id, headline: r.punchy_headline || r.headline, key: r.emphasis?.split(/[,|]/)[0]?.trim() || null }));
    try {
      const raw = await generate(
        `Translate these news headlines into ${lang.name} (${lang.native} script). Keep names of people, places and organisations accurate; keep it as punchy as the original. For each, also return "key": the translation of the given key word exactly as it appears inside your translated headline (or null). Return a JSON array of {"id","headline","key"} only.\n\n${JSON.stringify(input)}`,
        { json: true, temperature: 0.1, timeoutMs: 20000 },
      );
      const arr = parseJsonLoose<{ id: number; headline: string; key?: string | null }[]>(raw);
      await Promise.all((Array.isArray(arr) ? arr : []).map(async (t) => {
        const r = todo.find((x) => x.id === Number(t.id));
        if (!r || !t.headline) return;
        const data = { headline: t.headline, emphasis: t.key || null };
        out[r.id] = data;
        await save(r.id, lang.code, r.summarized_count, data);
      }));
    } catch { /* fall back to English for the rest */ }
  }
  return out;
}

/** Headline + full summary of one story. */
export async function translateStory(id: number, code: string): Promise<StoryTranslation | null> {
  const lang = langOf(code);
  if (lang.code === "en") return null;
  await ensureSchema();
  const [[r], [h]] = await Promise.all([load([id]), cachedRows([id], lang.code)]);
  if (!r) return null;
  if (h && h.summarized_count === r.summarized_count && h.data.summary !== undefined && h.data.headline) return h.data;
  if (!hasLLM()) return null;
  const src = { headline: r.punchy_headline || r.headline, key: r.emphasis?.split(/[,|]/)[0]?.trim() || null, summary: r.summary };
  const raw = await generate(
    `Translate this news story's JSON into ${lang.name} (${lang.native} script). Keep the same keys and structure; translate every string value. Be accurate and neutral; keep names correct. "key" must be the translation of the key word exactly as it appears in your translated headline (or null). Return JSON only.\n\n${JSON.stringify(src)}`,
    { json: true, temperature: 0.1, timeoutMs: 25000 },
  );
  const t = parseJsonLoose<{ headline: string; key?: string | null; summary?: StorySummary | null }>(raw);
  if (!t?.headline) return null;
  const data: StoryTranslation = { headline: t.headline, emphasis: t.key || null, summary: t.summary ?? null };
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
    // Serve a cached translation if there is one; otherwise show the originals now and translate in the background.
    await ensureSchema();
    const [hit] = await sql<{ value: string[] }[]>`select value from kv_cache where key = ${`tr:${lang.code}:${cacheKey}`}`;
    if (hit?.value?.length === texts.length) return hit.value;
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
