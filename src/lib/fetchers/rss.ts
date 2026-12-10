import { XMLParser } from "fast-xml-parser";
import { fetchText } from "./http";
import { cleanHeadline, domainOf, stripHtml, truncate } from "../text";
import type { RawItem } from "../types";
import type { FeedSource } from "../sources";

const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "@", textNodeName: "#text", cdataPropName: false as unknown as string });

const arr = <T,>(x: T | T[] | undefined): T[] => (x === undefined ? [] : Array.isArray(x) ? x : [x]);
const txt = (x: unknown): string => {
  if (x == null) return "";
  if (typeof x === "string" || typeof x === "number") return String(x);
  if (typeof x === "object" && "#text" in (x as Record<string, unknown>)) return String((x as Record<string, unknown>)["#text"]);
  return "";
};

function pickImage(it: Record<string, unknown>): string | undefined {
  const media = (it["media:content"] ?? it["media:thumbnail"]) as unknown;
  for (const m of arr(media as Record<string, string> | Record<string, string>[])) if (m?.["@url"]) return m["@url"];
  const enc = it["enclosure"] as Record<string, string> | undefined;
  if (enc?.["@url"] && /image/.test(enc["@type"] || "image")) return enc["@url"];
  const desc = txt(it["description"]) + txt(it["content:encoded"]);
  const m = desc.match(/<img[^>]+src=["']([^"']+)["']/i);
  return m?.[1];
}

export function parseFeed(xml: string, src: FeedSource): RawItem[] {
  const doc = parser.parse(xml);
  const out: RawItem[] = [];
  const channel = doc?.rss?.channel;
  const items = channel ? arr(channel.item) : arr(doc?.feed?.entry); // RSS or Atom
  for (const it of items as Record<string, unknown>[]) {
    let link = txt(it.link);
    if (!link && it.link) {
      const links = arr(it.link as Record<string, string>[]);
      link = (links.find((l) => l["@rel"] === "alternate") ?? links[0])?.["@href"] ?? "";
    }
    const guid = txt(it.guid);
    if (!link && /^https?:/.test(guid)) link = guid;
    if (!link) continue;

    let sourceName = src.name;
    let sourceDomain = domainOf(link);
    if (src.kind === "gnews") {
      const s = it.source as Record<string, string> | string | undefined;
      sourceName = txt(s) || "Google News";
      if (typeof s === "object" && s?.["@url"]) sourceDomain = domainOf(s["@url"]);
    }
    const title = cleanHeadline(txt(it.title), sourceName);
    if (!title || title.length < 12) continue;
    const rawDesc = txt(it.description) || txt(it.summary) || txt(it["content:encoded"]) || txt(it.content);
    // Google News descriptions are just a list of links — drop them.
    const snippet = src.kind === "gnews" ? "" : truncate(stripHtml(rawDesc), 600);
    const date = new Date(txt(it.pubDate) || txt(it.published) || txt(it.updated) || txt(it["dc:date"]) || Date.now());
    out.push({
      url: link.trim(),
      title,
      snippet,
      sourceName,
      sourceDomain,
      sourceKind: src.kind === "gnews" ? "gnews" : "rss",
      author: txt(it["dc:creator"]) || undefined,
      image: pickImage(it),
      publishedAt: isNaN(date.getTime()) ? new Date() : date,
      hint: src.hint,
    });
  }
  return out;
}

export async function fetchRss(src: FeedSource): Promise<RawItem[]> {
  const xml = await fetchText(src.url, { timeoutMs: 9000, headers: { accept: "application/rss+xml, application/xml, text/xml, */*" } });
  return parseFeed(xml, src).slice(0, 40);
}
