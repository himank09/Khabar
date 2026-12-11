import { sql } from "./db";

// A browser User-Agent: many newsrooms refuse bot agents for their article pages.
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
const WIKI_UA = "KhabarNews/1.0 (https://github.com/himank09/Khabar)";

async function ogImage(url: string): Promise<string | null> {
  const res = await fetch(url, { headers: { "user-agent": UA, accept: "text/html" }, signal: AbortSignal.timeout(4000), redirect: "follow" });
  if (!res.ok || !(res.headers.get("content-type") || "").includes("html")) return null;
  // only the <head> matters; stop reading after ~150 KB
  const reader = res.body?.getReader();
  if (!reader) return null;
  let html = "";
  const dec = new TextDecoder();
  while (html.length < 150_000) {
    const { done, value } = await reader.read();
    if (done) break;
    html += dec.decode(value, { stream: true });
    if (html.includes("</head>")) break;
  }
  reader.cancel().catch(() => {});
  const m = html.match(/<meta[^>]+(?:property|name)=["'](?:og:image|twitter:image)(?::src)?["'][^>]*content=["']([^"']+)["']/i)
    || html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["'](?:og:image|twitter:image)["']/i);
  if (!m) return null;
  try {
    const abs = new URL(m[1].replace(/&amp;/g, "&"), res.url).toString();
    return abs.startsWith("https://") ? abs : null;
  } catch { return null; }
}

/**
 * Top stories without a photo get the og:image of their lead newsroom article.
 * Capped per run and time-boxed so it never threatens the ingest budget.
 */
export async function enrichImages(limit = 15, deadline = Date.now() + 8000): Promise<number> {
  const ranked = await sql<{ id: string; url: string }[]>`
    select id, url from (
      select distinct on (c.id) c.id, i.url, c.importance, c.source_count, c.last_updated
      from clusters c join items i on i.cluster_id = c.id
      where c.image is null and c.last_updated > now() - interval '24 hours' and i.source_kind = 'rss'
      order by c.id, i.published_at asc
    ) t
    order by importance desc, source_count desc, last_updated desc
    limit ${limit}`;
  let found = 0;
  await Promise.all(ranked.map(async (r) => {
    if (Date.now() > deadline) return;
    const img = await ogImage(r.url).catch(() => null);
    if (img) { await sql`update clusters set image = ${img} where id = ${r.id} and image is null`; found++; }
  }));
  return found;
}

/** Lead image of the Wikipedia article for an entity (exact title, following redirects), if it has one. */
async function wikiImage(entity: string): Promise<string | null> {
  const u = `https://en.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(entity)}&redirects=1&prop=pageimages&piprop=thumbnail&pithumbsize=1200&format=json&origin=*`;
  const r = await fetch(u, { headers: { "user-agent": WIKI_UA }, signal: AbortSignal.timeout(4000) });
  if (!r.ok) return null;
  const j = (await r.json()) as { query?: { pages?: Record<string, { thumbnail?: { source: string; width: number; height: number } }> } };
  const t = Object.values(j.query?.pages ?? {})[0]?.thumbnail;
  // skip tiny images and maps/flags/logos (usually SVG renders)
  if (!t || t.width < 500 || /\.svg/i.test(t.source)) return null;
  return t.source;
}

/** A deterministic AI illustration for a headline (Pollinations, free, no key). The UI always labels it "AI illustration". */
export function aiIllustration(id: number | string, headline: string): string {
  const prompt = `editorial conceptual illustration for a news story: ${headline.slice(0, 160)}. flat textured paper style, warm muted palette with a deep red accent, no text, no letters, no logos, no real people's faces, not photorealistic`;
  return `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=1200&height=675&nologo=true&seed=${Number(id) % 100000}`;
}

const PROPER = /^[A-Z][\p{L}.'-]+(?:\s+[A-Z&][\p{L}.'-]+)*$/u;

/**
 * Stories still without a photo (mostly Google News items, whose links carry no image): first the Wikipedia image of
 * the story's main named entity, otherwise a labelled AI illustration. Never a real-looking photo that isn't real.
 */
export async function fillMissingImages(limit = 40, deadline = Date.now() + 8000): Promise<number> {
  const rows = await sql<{ id: string; headline: string; tags: string[] | null; location: string | null }[]>`
    select id, coalesce(punchy_headline, headline) as headline, tags, location from clusters
    where image is null and last_updated > now() - interval '36 hours'
      and (first_seen < now() - interval '30 minutes' or not exists (select 1 from items i where i.cluster_id = clusters.id and i.source_kind = 'rss'))
    order by importance desc nulls last, source_count desc, last_updated desc
    limit ${limit}`;
  let filled = 0;
  await Promise.all(rows.map(async (r) => {
    if (Date.now() > deadline) return;
    const entities = (r.tags ?? []).filter((t) => PROPER.test(t) && t.length > 2).slice(0, 2);
    let img: string | null = null;
    for (const e of entities) { img = await wikiImage(e).catch(() => null); if (img) break; }
    img ||= aiIllustration(r.id, r.headline);
    await sql`update clusters set image = ${img} where id = ${r.id} and image is null`;
    filled++;
  }));
  return filled;
}
