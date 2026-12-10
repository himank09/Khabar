export interface RawItem {
  url: string;
  title: string;
  snippet: string;
  sourceName: string;
  sourceDomain: string;
  sourceKind: "rss" | "gnews" | "x" | "reddit" | "hn" | "bluesky";
  author?: string;
  image?: string;
  publishedAt: Date;
  engagement?: number;
  hint?: string;
}

export interface StorySummary {
  what_we_know: string[];
  unclear: string[];
  why_it_matters: string;
  eli5: string;
  tldr: string;
}
