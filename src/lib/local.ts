import { sql } from "./db";
import { fetchRss } from "./fetchers/rss";
import type { RawItem } from "./types";

/** Live Google News search for a place, cached in Postgres for 20 minutes. */
export async function localHeadlines(place: string): Promise<RawItem[]> {
  const key = `local:${place.toLowerCase()}`;
  const [hit] = await sql<{ value: RawItem[]; updated_at: Date }[]>`select value, updated_at from kv_cache where key = ${key}`.catch(() => []);
  if (hit && Date.now() - new Date(hit.updated_at).getTime() < 20 * 60e3) return hit.value;
  try {
    const items = await fetchRss({
      id: "local", name: "Google News", kind: "gnews",
      url: `https://news.google.com/rss/search?q=${encodeURIComponent(`"${place}" when:2d`)}&hl=en-IN&gl=IN&ceid=IN:en`,
    });
    // collapse near-identical headlines
    const seen = new Set<string>();
    const out = items.filter((i) => { const k = i.title.toLowerCase().slice(0, 50); if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 12);
    await sql`insert into kv_cache (key, value, updated_at) values (${key}, ${sql.json(out as never)}, now())
      on conflict (key) do update set value = excluded.value, updated_at = now()`.catch(() => {});
    return out;
  } catch {
    return hit?.value ?? [];
  }
}
