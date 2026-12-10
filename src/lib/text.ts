const ENTITIES: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", hellip: "…", mdash: "—", ndash: "–",
  rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“",
};

export function decodeEntities(s: string): string {
  return s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, n) => ENTITIES[n.toLowerCase()] ?? m);
}

export function stripHtml(s: string | undefined | null): string {
  if (!s) return "";
  return decodeEntities(String(s).replace(/<!\[CDATA\[|\]\]>/g, "").replace(/<[^>]+>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
}

export function truncate(s: string, n: number) {
  return s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s;
}

const STOP = new Set(
  "a an the of to in on for and or but is are was were be been being by with at from as that this these those it its into over after before about amid says said say will would could should may might can has have had not no new live updates update news latest today breaking watch video photos who what when where why how than then also more most just up out off vs via per amid against during his her their our your they he she we you i us them him india's".split(" ")
);

export function tokens(s: string): string[] {
  return s
    .toLowerCase()
    .replace(/[’']s\b/g, "")
    .replace(/[^a-z0-9ऀ-ॿ\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOP.has(w))
    .map((w) => (w.length > 4 && w.endsWith("s") ? w.slice(0, -1) : w));
}

/** Normalized key used to catch exact-duplicate headlines across outlets. */
export function titleKey(title: string): string {
  return tokens(title).slice(0, 12).sort().join(" ");
}

export function jaccard(a: string[], b: string[]): number {
  if (!a.length || !b.length) return 0;
  const A = new Set(a), B = new Set(b);
  let inter = 0;
  for (const x of A) if (B.has(x)) inter++;
  return inter / (A.size + B.size - inter);
}

/** Overlap coefficient — robust when one text is much shorter (tweets vs headlines). */
export function overlap(a: string[], b: string[]): number {
  if (!a.length || !b.length) return 0;
  const A = new Set(a), B = new Set(b);
  let inter = 0;
  for (const x of A) if (B.has(x)) inter++;
  return inter / Math.min(A.size, B.size);
}

export function cosine(a: number[], b: number[]): number {
  let dot = 0, na = 0, nb = 0;
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) { dot += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; }
  return na && nb ? dot / Math.sqrt(na * nb) : 0;
}

export function domainOf(url: string): string {
  try { return new URL(url).hostname.replace(/^www\./, "").toLowerCase(); } catch { return ""; }
}

export function cleanHeadline(title: string, sourceName?: string): string {
  let t = stripHtml(title);
  // Google News appends " - Source"
  if (sourceName) {
    const suffix = ` - ${sourceName}`;
    if (t.endsWith(suffix)) t = t.slice(0, -suffix.length);
  }
  t = t.replace(/\s+[-|–]\s+(Times of India|The Hindu|NDTV|Hindustan Times|Reuters|BBC News|Mint|Moneycontrol|India Today)$/i, "");
  return t.trim();
}

export function timeAgo(d: Date | string): string {
  const ms = Date.now() - new Date(d).getTime();
  const m = Math.max(0, Math.round(ms / 60000));
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.round(h / 24)}d ago`;
}
