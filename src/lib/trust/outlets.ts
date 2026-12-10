/**
 * Outlet metadata for the trust engine. Independence is judged at the level of OWNERSHIP GROUP:
 * Times of India + Economic Times are one voice (Bennett Coleman), HT + Mint are one voice (HT Media), etc.
 * Type and geography give the "bridging" dimension: agreement between a wire, a public broadcaster,
 * an Indian daily and a foreign newsroom is much stronger evidence than five sister sites agreeing.
 */
export type OutletType = "wire" | "official" | "broadcaster" | "national" | "digital" | "international" | "aggregator" | "social" | "community";

interface OutletMeta { group: string; type: OutletType; geo: "IN" | "INTL"; cred: number }

const M = (group: string, type: OutletType, geo: "IN" | "INTL", cred: number): OutletMeta => ({ group, type, geo, cred });

export const OUTLETS: Record<string, OutletMeta> = {
  // wires & official
  "reuters.com": M("Reuters", "wire", "INTL", 1), "apnews.com": M("AP", "wire", "INTL", 1), "afp.com": M("AFP", "wire", "INTL", 1),
  "ptinews.com": M("PTI", "wire", "IN", 0.95), "aninews.in": M("ANI", "wire", "IN", 0.85), "ians.in": M("IANS", "wire", "IN", 0.8),
  "pib.gov.in": M("Govt of India", "official", "IN", 0.9), "mea.gov.in": M("Govt of India", "official", "IN", 0.9), "rbi.org.in": M("RBI", "official", "IN", 0.95),
  // Indian newsrooms by ownership group
  "timesofindia.indiatimes.com": M("Bennett Coleman", "national", "IN", 0.8), "economictimes.indiatimes.com": M("Bennett Coleman", "national", "IN", 0.85),
  "hindustantimes.com": M("HT Media", "national", "IN", 0.85), "livemint.com": M("HT Media", "national", "IN", 0.85),
  "thehindu.com": M("The Hindu Group", "national", "IN", 0.9), "thehindubusinessline.com": M("The Hindu Group", "national", "IN", 0.88),
  "indianexpress.com": M("Indian Express Group", "national", "IN", 0.9), "financialexpress.com": M("Indian Express Group", "national", "IN", 0.82),
  "ndtv.com": M("NDTV", "broadcaster", "IN", 0.8), "indiatoday.in": M("India Today Group", "broadcaster", "IN", 0.75), "aajtak.in": M("India Today Group", "broadcaster", "IN", 0.7),
  "news18.com": M("Network18", "broadcaster", "IN", 0.65), "moneycontrol.com": M("Network18", "digital", "IN", 0.75), "firstpost.com": M("Network18", "digital", "IN", 0.7), "cnbctv18.com": M("Network18", "broadcaster", "IN", 0.75),
  "business-standard.com": M("Business Standard", "national", "IN", 0.85), "deccanherald.com": M("Printers Mysore", "national", "IN", 0.8),
  "theprint.in": M("ThePrint", "digital", "IN", 0.8), "scroll.in": M("Scroll", "digital", "IN", 0.8), "thewire.in": M("The Wire", "digital", "IN", 0.75),
  "thequint.com": M("Quint", "digital", "IN", 0.72), "newindianexpress.com": M("New Indian Express", "national", "IN", 0.8), "telegraphindia.com": M("ABP", "national", "IN", 0.8),
  "espncricinfo.com": M("ESPN", "digital", "INTL", 0.85), "ddnews.gov.in": M("Prasar Bharati", "broadcaster", "IN", 0.8), "newsonair.gov.in": M("Prasar Bharati", "broadcaster", "IN", 0.8),
  // international
  "bbc.com": M("BBC", "international", "INTL", 0.95), "bbc.co.uk": M("BBC", "international", "INTL", 0.95), "theguardian.com": M("Guardian", "international", "INTL", 0.9),
  "aljazeera.com": M("Al Jazeera", "international", "INTL", 0.85), "nytimes.com": M("NYT", "international", "INTL", 0.95), "washingtonpost.com": M("WaPo", "international", "INTL", 0.9),
  "bloomberg.com": M("Bloomberg", "international", "INTL", 0.95), "ft.com": M("FT", "international", "INTL", 0.95), "wsj.com": M("Dow Jones", "international", "INTL", 0.95),
  "cnn.com": M("CNN", "international", "INTL", 0.85), "cnbc.com": M("NBCU", "international", "INTL", 0.85), "theverge.com": M("Vox Media", "digital", "INTL", 0.8), "techcrunch.com": M("TechCrunch", "digital", "INTL", 0.8),
  // platforms
  "x.com": M("X", "social", "INTL", 0.5), "bsky.app": M("Bluesky", "social", "INTL", 0.55), "reddit.com": M("Reddit", "community", "INTL", 0.3), "news.ycombinator.com": M("HN", "community", "INTL", 0.4),
};

export function outletMeta(domain: string, sourceName = ""): OutletMeta {
  const d = domain.toLowerCase().replace(/^www\./, "");
  if (OUTLETS[d]) return OUTLETS[d];
  for (const k of Object.keys(OUTLETS)) if (d.endsWith("." + k)) return OUTLETS[k];
  if (/\.(gov|nic)\.in$/.test(d) || /\.gov$/.test(d)) return M(d, "official", d.endsWith(".in") ? "IN" : "INTL", 0.9);
  // unknown outlet: its own group, modest credibility
  return M(sourceName || d, d.endsWith(".in") ? "national" : "digital", d.endsWith(".in") ? "IN" : "INTL", 0.6);
}

/** X accounts we ingest that are newsrooms/officials (not anonymous) and the newsroom they speak for. */
export const X_PRIMARY = new Set(["@PIB_India"]);
export const X_WIRE = new Set(["@ANI", "@PTI_News", "@Reuters", "@AP"]);
