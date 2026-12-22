import { cached } from "./cache";
import { fetchRss } from "./fetchers/rss";
import type { RawItem } from "./types";

/** Live Google News search for a place, cached in L1 + Postgres for 20 minutes. */
export async function localHeadlines(place: string): Promise<RawItem[]> {
  const key = `local:${place.toLowerCase()}`;
  const out = await cached<RawItem[]>(key, 20 * 60e3, async () => {
    const items = await fetchRss({
      id: "local", name: "Google News", kind: "gnews",
      url: `https://news.google.com/rss/search?q=${encodeURIComponent(`"${place}" when:2d`)}&hl=en-IN&gl=IN&ceid=IN:en`,
    });
    // collapse near-identical headlines
    const seen = new Set<string>();
    return items.filter((i) => { const k = i.title.toLowerCase().slice(0, 50); if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 12);
  });
  return out ?? [];
}
