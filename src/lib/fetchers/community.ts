import { fetchJson } from "./http";
import { domainOf, stripHtml, truncate } from "../text";
import type { RawItem } from "../types";
import type { FeedSource } from "../sources";
import { BLUESKY_ACCOUNTS } from "../sources";

interface HNHit { title: string; url?: string; objectID: string; points: number; num_comments: number; created_at: string; author: string; story_text?: string }

export async function fetchHN(src: FeedSource): Promise<RawItem[]> {
  const data = await fetchJson<{ hits: HNHit[] }>(src.url);
  return data.hits
    .filter((h) => h.title && h.points >= 40)
    .map((h) => ({
      url: h.url || `https://news.ycombinator.com/item?id=${h.objectID}`,
      title: h.title,
      snippet: truncate(stripHtml(h.story_text || ""), 400) || `${h.points} points · ${h.num_comments} comments on Hacker News`,
      sourceName: "Hacker News",
      sourceDomain: "news.ycombinator.com",
      sourceKind: "hn" as const,
      author: h.author,
      publishedAt: new Date(h.created_at),
      engagement: h.points + h.num_comments,
      hint: src.hint,
    }));
}

interface RedditChild { data: { title: string; url: string; permalink: string; selftext: string; created_utc: number; score: number; num_comments: number; stickied: boolean; over_18: boolean; is_self: boolean; thumbnail?: string; preview?: { images?: { source?: { url: string } }[] } } }

export async function fetchReddit(src: FeedSource): Promise<RawItem[]> {
  const data = await fetchJson<{ data: { children: RedditChild[] } }>(src.url, { headers: { "user-agent": "khabar-news/1.0 (news aggregator)" } });
  return data.data.children
    .map((c) => c.data)
    .filter((d) => !d.stickied && !d.over_18 && d.score >= 50)
    .map((d) => {
      const img = d.preview?.images?.[0]?.source?.url?.replace(/&amp;/g, "&");
      return {
        url: `https://www.reddit.com${d.permalink}`,
        title: stripHtml(d.title),
        snippet: truncate(stripHtml(d.selftext), 400) || (d.is_self ? "" : `Links to ${domainOf(d.url)}`),
        sourceName: src.name,
        sourceDomain: "reddit.com",
        sourceKind: "reddit" as const,
        image: img,
        publishedAt: new Date(d.created_utc * 1000),
        engagement: d.score + d.num_comments,
        hint: src.hint,
      };
    });
}

interface BskyFeed { feed: { post: { uri: string; author: { handle: string; displayName?: string }; record: { text: string; createdAt: string }; embed?: { external?: { uri: string; title: string; description: string; thumb?: string } }; likeCount?: number; repostCount?: number } ; reason?: unknown }[] }

export async function fetchBluesky(): Promise<RawItem[]> {
  const out: RawItem[] = [];
  await Promise.all(
    BLUESKY_ACCOUNTS.map(async (actor) => {
      try {
        const data = await fetchJson<BskyFeed>(`https://public.api.bsky.app/xrpc/app.bsky.feed.getAuthorFeed?actor=${actor}&limit=15&filter=posts_no_replies`);
        for (const { post, reason } of data.feed) {
          if (reason) continue; // skip reposts
          const ext = post.embed?.external;
          const text = post.record.text || ext?.title || "";
          if (text.length < 20) continue;
          const rkey = post.uri.split("/").pop();
          out.push({
            url: `https://bsky.app/profile/${post.author.handle}/post/${rkey}`,
            title: truncate(ext?.title || text.split("\n")[0], 200),
            snippet: truncate(ext?.description || text, 400),
            sourceName: post.author.displayName || post.author.handle,
            sourceDomain: "bsky.app",
            sourceKind: "bluesky",
            author: post.author.handle,
            image: ext?.thumb,
            publishedAt: new Date(post.record.createdAt),
            engagement: (post.likeCount ?? 0) + (post.repostCount ?? 0),
          });
        }
      } catch {
        /* one account failing shouldn't sink the rest */
      }
    })
  );
  return out;
}
