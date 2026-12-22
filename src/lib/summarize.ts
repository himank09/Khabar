import { sql } from "./db";
import { generate, hasLLM, parseJsonLoose } from "./llm";
import { CATEGORIES } from "./sources";
import { truncate } from "./text";
import type { StorySummary } from "./types";

interface ClusterForSummary { id: number; items: { title: string; snippet: string; source_name: string; source_kind: string; published_at: Date }[] }

interface LlmStory extends StorySummary {
  id: number;
  headline: string;
  category: string;
  importance: number;
  location: string | null;
  tags: string[];
  punchy_headline?: string;
  emphasis?: string;
  claims?: { claim: string; support: number; contradict: number }[];
  sensationalism?: number;
  primary_evidence?: boolean;
  contested?: boolean;
}

const PROMPT = (clusters: ClusterForSummary[]) => `You are the editor of Khabar, an India-first, trust-first news site. Each story below is a cluster of reports about what should be ONE news event, gathered from outlets, X (Twitter) posts and community sites.

For EACH story, write a JSON object with:
- "id": the story id given.
- "headline": a neutral, factual headline (max 14 words). Remove clickbait, sensationalism, questions and emotive words. State who did what. No outlet names.
- "punchy_headline": a catchy, magazine-style version of the headline (max 10 words) that makes people want to read, but is still 100% accurate to the reports. No clickbait, no questions, no exaggeration, no invented facts.
- "emphasis": the 1-2 key words from punchy_headline that carry the story (copied exactly as they appear in punchy_headline), comma-separated. They will be set in italics.
- "category": one of ${JSON.stringify(CATEGORIES)}. Use "India" for Indian domestic news that is not clearly Business/Sports/Tech/Entertainment/Politics; "Politics" for elections, parties, government decisions.
- "importance": 0-10. 9-10 = major national/global event (wars, disasters with deaths, major policy, election results); 6-8 = significant (big company or market moves, major court rulings, notable sports results); 3-5 = routine; 0-2 = trivia, celebrity gossip, listicles, horoscopes, deals/shopping.
- "location": the most specific place the event happened ("Mumbai, Maharashtra", "Kerala", "Gaza", "United States") or null.
- "tldr": 1-2 sentences, plain English, the single most important takeaway.
- "what_we_know": 2-4 short bullet strings of facts reported by the sources. Prefer facts confirmed by multiple sources.
- "unclear": 0-3 bullet strings on what is disputed, unconfirmed, or differs between sources (e.g. different casualty counts). Empty array if nothing is disputed. Never invent disagreements.
- "why_it_matters": one sentence on the impact for readers (Indian readers where relevant).
- "eli5": 2 short sentences explaining it to a 12-year-old.
- "tags": up to 4 short topic tags (people, orgs, places).
- "claims": the 1-3 central factual claims of the story. For each: {"claim": short statement, "support": number of the reports above that state or confirm it, "contradict": number of reports that deny it or give conflicting facts (different numbers, names, outcomes)}. Count reports, not words. Be strict: silence is neither support nor contradiction.
- "sensationalism": 0-1, how sensational/emotive/clickbait the reports' wording is (0 = sober wire copy, 1 = outrage bait).
- "primary_evidence": true if the reports cite an on-record statement, official document, court order, data release or first-hand footage; else false.
- "contested": true if the reports materially disagree on what happened.

Only use information in the reports. If the reports seem to be about different events, summarise the main one. Return {"stories": [...]} and nothing else.

${clusters
  .map(
    (c) =>
      `### Story id ${c.id}\n` +
      c.items
        .slice(0, 10)
        .map((i) => `- [${i.source_kind === "x" ? "X post" : i.source_kind} · ${i.source_name}] ${i.title}${i.snippet && i.snippet !== i.title ? ` — ${truncate(i.snippet, 280)}` : ""}`)
        .join("\n")
  )
  .join("\n\n")}`;

export async function summarizePending(opts: { maxClusters?: number; batchSize?: number; deadline?: number } = {}) {
  const { maxClusters = 36, batchSize = 6, deadline = Date.now() + 35000 } = opts;
  if (!hasLLM()) return { summarized: 0, failed: 0, summarizedIds: [] as number[], skipped: "no-llm" };
  // Prioritise stories that changed, have more sources, and are recent.
  const pending = await sql<{ id: string }[]>`
    select id from clusters
    where item_count <> summarized_count and last_updated > now() - interval '36 hours'
      and (source_count + social_count >= 2 or summarized_at is null)
    order by (summarized_at is null) desc, (source_count * 2 + x_count + social_count) desc, last_updated desc
    limit ${maxClusters}`;
  if (!pending.length) return { summarized: 0, failed: 0, summarizedIds: [] as number[] };
  const ids = pending.map((p) => Number(p.id));
  const items = await sql<{ cluster_id: string; title: string; snippet: string; source_name: string; source_kind: string; published_at: Date }[]>`
    select cluster_id, title, snippet, source_name, source_kind, published_at from items
    where cluster_id = any(${ids}) order by published_at asc`;
  const byId = new Map<number, ClusterForSummary>(ids.map((id) => [id, { id, items: [] }]));
  for (const it of items) byId.get(Number(it.cluster_id))?.items.push(it);

  const batches: ClusterForSummary[][] = [];
  const list = [...byId.values()].filter((c) => c.items.length);
  for (let i = 0; i < list.length; i += batchSize) batches.push(list.slice(i, i + batchSize));

  let summarized = 0, failed = 0;
  const summarizedIds: number[] = [];
  const errors: string[] = [];
  // limited concurrency to stay inside free-tier rate limits
  const queue = [...batches];
  async function worker() {
    while (queue.length && Date.now() < deadline) {
      const batch = queue.shift()!;
      try {
        const raw = await generate(PROMPT(batch), { json: true, timeoutMs: Math.max(5000, Math.min(30000, deadline - Date.now())) });
        const parsed = parseJsonLoose<{ stories: LlmStory[] } | LlmStory[]>(raw);
        const stories = Array.isArray(parsed) ? parsed : parsed.stories ?? [];
        for (const s of stories) {
          const c = byId.get(Number(s.id));
          if (!c || !s.headline) continue;
          const summary: StorySummary = {
            tldr: s.tldr ?? "",
            what_we_know: (s.what_we_know ?? []).slice(0, 4),
            unclear: (s.unclear ?? []).slice(0, 3),
            why_it_matters: s.why_it_matters ?? "",
            eli5: s.eli5 ?? "",
          };
          const cat = CATEGORIES.includes(s.category as (typeof CATEGORIES)[number]) ? s.category : "India";
          await sql`update clusters set headline = ${truncate(s.headline, 160)}, summary = ${sql.json(summary as never)},
            category = ${cat}, importance = ${Math.max(0, Math.min(10, Number(s.importance) || 4))},
            location = ${s.location || null},
            punchy_headline = ${s.punchy_headline ? truncate(String(s.punchy_headline), 120) : null}, emphasis = ${s.emphasis ? String(s.emphasis).slice(0, 60) : null}, tags = ${(s.tags ?? []).slice(0, 4).map(String)},
            trust_llm = ${sql.json({ claims: (s.claims ?? []).slice(0, 3), sensationalism: Number(s.sensationalism) || 0, primary_evidence: Boolean(s.primary_evidence), contested: Boolean(s.contested) } as never)},
            summarized_count = ${c.items.length}, summarized_at = now()
            where id = ${c.id}`;
          summarized++;
          summarizedIds.push(c.id);
        }
      } catch (e) {
        failed += batch.length;
        errors.push((e as Error).message.slice(0, 200));
      }
    }
  }
  await Promise.all([worker(), worker()]);
  return { summarized, failed, summarizedIds, errors: errors.slice(0, 5) };
}
