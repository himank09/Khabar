/**
 * Free X (Twitter) ingestion with layered fallbacks — no paid API.
 *  1. Logged-in web GraphQL using cookies from a throwaway account (X_AUTH_TOKEN + X_CT0), if configured.
 *  2. Nitter-compatible RSS mirrors (NITTER_INSTANCES, comma-separated).
 *  3. The public embed/syndication timeline used by X's own website widgets.
 * Each account tries the strategies in order and stops at the first that yields posts.
 */
import { XMLParser } from "fast-xml-parser";
import { fetchText, UA } from "./http";
import { stripHtml, truncate } from "../text";
import type { RawItem } from "../types";
import { X_ACCOUNTS } from "../sources";

type Acc = (typeof X_ACCOUNTS)[number];
export interface XResult { items: RawItem[]; strategyCounts: Record<string, number>; errors: string[] }

const xml = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "@" });

function toItem(acc: Acc, id: string, text: string, created: string | Date, engagement = 0, image?: string): RawItem | null {
  const clean = stripHtml(text).replace(/https?:\/\/t\.co\/\S+/g, "").replace(/\s+/g, " ").trim();
  if (clean.length < 25 || /^RT @/.test(clean)) return null;
  const firstLine = clean.split(/(?<=[.!?])\s/)[0];
  return {
    url: `https://x.com/${acc.handle}/status/${id}`,
    title: truncate(firstLine.length > 30 ? firstLine : clean, 180),
    snippet: truncate(clean, 500),
    sourceName: `${acc.name} on X`,
    sourceDomain: "x.com",
    sourceKind: "x",
    author: "@" + acc.handle,
    image,
    publishedAt: new Date(created),
    engagement,
    hint: acc.hint,
  };
}

// ---------- 1. Cookie-authenticated GraphQL ----------
const BEARER =
  "AAAAAAAAAAAAAAAAAAAAANRILgAAAAAAnNwIzUejRCOuH5E6I8xnZz4puTs%3D1Zv7ttfk8LF81IUq16cHjhLTvJu4FA33AGWWjCpTnA";
const FEATURES = {
  rweb_tipjar_consumption_enabled: true, responsive_web_graphql_exclude_directive_enabled: true, verified_phone_label_enabled: false,
  creator_subscriptions_tweet_preview_api_enabled: true, responsive_web_graphql_timeline_navigation_enabled: true,
  responsive_web_graphql_skip_user_profile_image_extensions_enabled: false, communities_web_enable_tweet_community_results_fetch: true,
  c9s_tweet_anatomy_moderator_badge_enabled: true, articles_preview_enabled: true, responsive_web_edit_tweet_api_enabled: true,
  graphql_is_translatable_rweb_tweet_is_translatable_enabled: true, view_counts_everywhere_api_enabled: true,
  longform_notetweets_consumption_enabled: true, responsive_web_twitter_article_tweet_consumption_enabled: true,
  tweet_awards_web_tipping_enabled: false, creator_subscriptions_quote_tweet_preview_enabled: false,
  freedom_of_speech_not_reach_fetch_enabled: true, standardized_nudges_misinfo: true,
  tweet_with_visibility_results_prefer_gql_limited_actions_policy_enabled: true, rweb_video_timestamps_enabled: true,
  longform_notetweets_rich_text_read_enabled: true, longform_notetweets_inline_media_enabled: true,
  responsive_web_enhance_cards_enabled: false, hidden_profile_subscriptions_enabled: true, subscriptions_verification_info_is_identity_verified_enabled: true,
  subscriptions_verification_info_verified_since_enabled: true, highlights_tweets_tab_ui_enabled: true, responsive_web_twitter_article_notes_tab_enabled: true,
  subscriptions_feature_can_gift_premium: true,
};
const userIdCache = new Map<string, string>();

async function gql(op: string, qid: string, variables: object) {
  const token = process.env.X_AUTH_TOKEN!, ct0 = process.env.X_CT0!;
  const url = `https://x.com/i/api/graphql/${qid}/${op}?variables=${encodeURIComponent(JSON.stringify(variables))}&features=${encodeURIComponent(JSON.stringify(FEATURES))}`;
  const res = await fetch(url, {
    headers: {
      authorization: `Bearer ${decodeURIComponent(BEARER)}`, "x-csrf-token": ct0, cookie: `auth_token=${token}; ct0=${ct0}`,
      "x-twitter-auth-type": "OAuth2Session", "x-twitter-active-user": "yes", "user-agent": UA, "content-type": "application/json",
    },
    cache: "no-store",
    signal: AbortSignal.timeout(9000),
  });
  if (!res.ok) throw new Error(`x-gql ${op} HTTP ${res.status}`);
  return res.json();
}

async function viaGraphQL(acc: Acc): Promise<RawItem[]> {
  if (!process.env.X_AUTH_TOKEN || !process.env.X_CT0) return [];
  let uid = userIdCache.get(acc.handle);
  if (!uid) {
    const u = await gql("UserByScreenName", process.env.X_QID_USER || "xmU6X_CKVnQ5lSrCbAmJsg", { screen_name: acc.handle, withSafetyModeUserFields: true });
    uid = u?.data?.user?.result?.rest_id;
    if (!uid) return [];
    userIdCache.set(acc.handle, uid);
  }
  const t = await gql("UserTweets", process.env.X_QID_TWEETS || "E3opETHurmVJflFsUBVuUQ", {
    userId: uid, count: 20, includePromotedContent: false, withQuickPromoteEligibilityTweetFields: false, withVoice: false, withV2Timeline: true,
  });
  const instructions = t?.data?.user?.result?.timeline_v2?.timeline?.instructions ?? t?.data?.user?.result?.timeline?.timeline?.instructions ?? [];
  const out: RawItem[] = [];
  for (const ins of instructions) {
    for (const e of ins.entries ?? []) {
      const r = e?.content?.itemContent?.tweet_results?.result;
      const leg = r?.legacy ?? r?.tweet?.legacy;
      if (!leg) continue;
      const text = r?.note_tweet?.note_tweet_results?.result?.text ?? leg.full_text;
      const it = toItem(acc, leg.id_str, text, leg.created_at, (leg.favorite_count ?? 0) + (leg.retweet_count ?? 0), leg.entities?.media?.[0]?.media_url_https);
      if (it) out.push(it);
    }
  }
  return out;
}

// ---------- 2. Nitter-compatible RSS mirrors ----------
function nitterInstances() {
  return (process.env.NITTER_INSTANCES || "nitter.net,xcancel.com,nitter.poast.org,nitter.privacyredirect.com,lightbrd.com")
    .split(",").map((s) => s.trim()).filter(Boolean);
}
const deadInstances = new Map<string, number>();

async function viaNitter(acc: Acc): Promise<RawItem[]> {
  for (const host of nitterInstances()) {
    if ((deadInstances.get(host) ?? 0) > Date.now()) continue;
    try {
      const body = await fetchText(`https://${host}/${acc.handle}/rss`, { timeoutMs: 6000, headers: { accept: "application/rss+xml" } });
      if (!body.includes("<rss")) throw new Error("not rss");
      const doc = xml.parse(body);
      const items = [].concat(doc?.rss?.channel?.item ?? []) as Record<string, string>[];
      const out: RawItem[] = [];
      for (const it of items) {
        const id = String(it.link || it.guid || "").match(/status\/(\d+)/)?.[1];
        if (!id) continue;
        const img = String(it.description || "").match(/<img[^>]+src="([^"]+)"/)?.[1];
        const x = toItem(acc, id, String(it.description || it.title), it.pubDate, 0, img?.startsWith("http") ? img : undefined);
        if (x) out.push(x);
      }
      if (out.length) return out;
    } catch {
      deadInstances.set(host, Date.now() + 30 * 60 * 1000); // back off this mirror for 30 min
    }
  }
  return [];
}

// ---------- 3. Public syndication (embed) timeline ----------
async function viaSyndication(acc: Acc): Promise<RawItem[]> {
  const html = await fetchText(`https://syndication.twitter.com/srv/timeline-profile/screen-name/${acc.handle}?showReplies=false`, { timeoutMs: 8000 });
  const m = html.match(/<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/);
  if (!m) return [];
  const data = JSON.parse(m[1]);
  const entries = data?.props?.pageProps?.timeline?.entries ?? [];
  const out: RawItem[] = [];
  for (const e of entries) {
    const tw = e?.content?.tweet;
    if (!tw) continue;
    const it = toItem(acc, tw.id_str, tw.full_text ?? tw.text, tw.created_at, (tw.favorite_count ?? 0) + (tw.retweet_count ?? 0), tw.entities?.media?.[0]?.media_url_https);
    if (it) out.push(it);
  }
  return out;
}

const STRATEGIES: [string, (a: Acc) => Promise<RawItem[]>][] = [
  ["graphql", viaGraphQL],
  ["nitter", viaNitter],
  ["syndication", viaSyndication],
];

export async function fetchX(): Promise<XResult> {
  const strategyCounts: Record<string, number> = {};
  const errors: string[] = [];
  const all: RawItem[] = [];
  const cutoff = Date.now() - 36 * 3600 * 1000;
  await Promise.all(
    X_ACCOUNTS.map(async (acc) => {
      for (const [name, fn] of STRATEGIES) {
        try {
          const items = (await fn(acc)).filter((i) => i.publishedAt.getTime() > cutoff);
          if (items.length) {
            strategyCounts[name] = (strategyCounts[name] ?? 0) + items.length;
            all.push(...items.slice(0, 15));
            return;
          }
        } catch (e) {
          errors.push(`@${acc.handle} ${name}: ${(e as Error).message}`.slice(0, 160));
        }
      }
    })
  );
  return { items: all, strategyCounts, errors: errors.slice(0, 20) };
}
