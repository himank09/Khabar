export type SourceKind = "rss" | "gnews" | "x" | "reddit" | "hn" | "bluesky";

export interface FeedSource {
  id: string;
  name: string;
  kind: SourceKind;
  url: string;
  hint?: string; // category hint
}

const GN = (q: string) =>
  `https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=en-IN&gl=IN&ceid=IN:en`;
const GNT = (topic: string) =>
  `https://news.google.com/rss/headlines/section/topic/${topic}?hl=en-IN&gl=IN&ceid=IN:en`;

export const RSS_SOURCES: FeedSource[] = [
  // Indian publishers
  { id: "thehindu", name: "The Hindu", kind: "rss", url: "https://www.thehindu.com/news/national/feeder/default.rss", hint: "India" },
  { id: "thehindu-intl", name: "The Hindu", kind: "rss", url: "https://www.thehindu.com/news/international/feeder/default.rss", hint: "World" },
  { id: "ie", name: "Indian Express", kind: "rss", url: "https://indianexpress.com/section/india/feed/", hint: "India" },
  { id: "toi", name: "Times of India", kind: "rss", url: "https://timesofindia.indiatimes.com/rssfeedstopstories.cms" },
  { id: "ndtv", name: "NDTV", kind: "rss", url: "https://feeds.feedburner.com/ndtvnews-top-stories" },
  { id: "ht", name: "Hindustan Times", kind: "rss", url: "https://www.hindustantimes.com/feeds/rss/india-news/rssfeed.xml", hint: "India" },
  { id: "mint", name: "Mint", kind: "rss", url: "https://www.livemint.com/rss/news", hint: "Business" },
  { id: "et", name: "Economic Times", kind: "rss", url: "https://economictimes.indiatimes.com/rssfeedstopstories.cms", hint: "Business" },
  { id: "theprint", name: "ThePrint", kind: "rss", url: "https://theprint.in/feed/", hint: "India" },
  { id: "scroll", name: "Scroll", kind: "rss", url: "https://feeds.feedburner.com/ScrollinArticles.rss", hint: "India" },
  { id: "cricinfo", name: "ESPNcricinfo", kind: "rss", url: "https://www.espncricinfo.com/rss/content/story/feeds/0.xml", hint: "Sports" },
  // Global
  { id: "bbc-world", name: "BBC News", kind: "rss", url: "https://feeds.bbci.co.uk/news/world/rss.xml", hint: "World" },
  { id: "bbc-asia", name: "BBC News", kind: "rss", url: "https://feeds.bbci.co.uk/news/world/asia/india/rss.xml", hint: "India" },
  { id: "aljazeera", name: "Al Jazeera", kind: "rss", url: "https://www.aljazeera.com/xml/rss/all.xml", hint: "World" },
  { id: "guardian", name: "The Guardian", kind: "rss", url: "https://www.theguardian.com/world/rss", hint: "World" },
  { id: "verge", name: "The Verge", kind: "rss", url: "https://www.theverge.com/rss/index.xml", hint: "Tech" },
  { id: "techcrunch", name: "TechCrunch", kind: "rss", url: "https://techcrunch.com/feed/", hint: "Tech" },
  // Google News aggregates (India edition) — catches Reuters/AP/PTI etc.
  { id: "gn-top", name: "Google News", kind: "gnews", url: "https://news.google.com/rss?hl=en-IN&gl=IN&ceid=IN:en" },
  { id: "gn-nation", name: "Google News", kind: "gnews", url: GNT("NATION"), hint: "India" },
  { id: "gn-world", name: "Google News", kind: "gnews", url: GNT("WORLD"), hint: "World" },
  { id: "gn-business", name: "Google News", kind: "gnews", url: GNT("BUSINESS"), hint: "Business" },
  { id: "gn-tech", name: "Google News", kind: "gnews", url: GNT("TECHNOLOGY"), hint: "Tech" },
  { id: "gn-sports", name: "Google News", kind: "gnews", url: GNT("SPORTS"), hint: "Sports" },
  { id: "gn-ent", name: "Google News", kind: "gnews", url: GNT("ENTERTAINMENT"), hint: "Entertainment" },
  { id: "gn-science", name: "Google News", kind: "gnews", url: GNT("SCIENCE"), hint: "Science" },
  { id: "gn-health", name: "Google News", kind: "gnews", url: GNT("HEALTH"), hint: "Health" },
  { id: "gn-reuters", name: "Google News", kind: "gnews", url: GN("site:reuters.com when:1d"), hint: "World" },
];

export const COMMUNITY_SOURCES: FeedSource[] = [
  { id: "hn", name: "Hacker News", kind: "hn", url: "https://hn.algolia.com/api/v1/search?tags=front_page&hitsPerPage=30", hint: "Tech" },
  { id: "r-india", name: "r/india", kind: "reddit", url: "https://www.reddit.com/r/india/hot.json?limit=25", hint: "India" },
  { id: "r-worldnews", name: "r/worldnews", kind: "reddit", url: "https://www.reddit.com/r/worldnews/hot.json?limit=25", hint: "World" },
  { id: "r-technology", name: "r/technology", kind: "reddit", url: "https://www.reddit.com/r/technology/hot.json?limit=20", hint: "Tech" },
];

// Newsrooms and officials that break news on X first.
export const X_ACCOUNTS: { handle: string; name: string; hint?: string }[] = [
  { handle: "ANI", name: "ANI" },
  { handle: "PTI_News", name: "PTI" },
  { handle: "ndtv", name: "NDTV" },
  { handle: "htTweets", name: "Hindustan Times" },
  { handle: "IndianExpress", name: "Indian Express" },
  { handle: "the_hindu", name: "The Hindu" },
  { handle: "timesofindia", name: "Times of India" },
  { handle: "PIB_India", name: "PIB India", hint: "India" },
  { handle: "Reuters", name: "Reuters", hint: "World" },
  { handle: "AP", name: "AP", hint: "World" },
  { handle: "BBCBreaking", name: "BBC Breaking", hint: "World" },
  { handle: "livemint", name: "Mint", hint: "Business" },
  { handle: "ESPNcricinfo", name: "ESPNcricinfo", hint: "Sports" },
  { handle: "verge", name: "The Verge", hint: "Tech" },
];

export const BLUESKY_ACCOUNTS = ["reuters.com", "apnews.com", "bbcnews.bsky.social", "theguardian.com"];

// Source credibility: 1.0 = wire / top-tier newsroom, lower for aggregators & social.
const CRED: Record<string, number> = {
  "reuters.com": 1, "apnews.com": 1, "pti": 1, "ptinews.com": 1, "aninews.in": 0.85, "ani": 0.85,
  "bbc.com": 0.95, "bbc.co.uk": 0.95, "thehindu.com": 0.9, "indianexpress.com": 0.9,
  "hindustantimes.com": 0.85, "livemint.com": 0.85, "economictimes.indiatimes.com": 0.85,
  "timesofindia.indiatimes.com": 0.8, "ndtv.com": 0.8, "theprint.in": 0.8, "scroll.in": 0.8,
  "aljazeera.com": 0.85, "theguardian.com": 0.9, "nytimes.com": 0.95, "bloomberg.com": 0.95,
  "ft.com": 0.95, "wsj.com": 0.95, "cnbc.com": 0.85, "theverge.com": 0.8, "techcrunch.com": 0.8,
  "espncricinfo.com": 0.85, "pib.gov.in": 0.9, "news.ycombinator.com": 0.4, "reddit.com": 0.3,
  "x.com": 0.5, "bsky.app": 0.6, "moneycontrol.com": 0.75, "business-standard.com": 0.85,
  "indiatoday.in": 0.75, "news18.com": 0.65, "firstpost.com": 0.7, "deccanherald.com": 0.8,
  "thewire.in": 0.75, "cnn.com": 0.85, "washingtonpost.com": 0.9, "aljazeera.net": 0.85,
};

export function credibilityFor(domainOrName: string): number {
  const d = domainOrName.toLowerCase().replace(/^www\./, "");
  if (CRED[d] !== undefined) return CRED[d];
  for (const k of Object.keys(CRED)) if (d.endsWith("." + k)) return CRED[k];
  return 0.6;
}

export const CATEGORIES = ["India", "World", "Business", "Tech", "Sports", "Entertainment", "Science", "Health", "Politics"] as const;
