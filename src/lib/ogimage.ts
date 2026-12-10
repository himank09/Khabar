import { sql } from "./db";

const UA = "Mozilla/5.0 (compatible; KhabarBot/1.0; +https://github.com/himank09/khabar)";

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
