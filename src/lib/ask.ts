import { sql } from "./db";
import { embed, generate, hasLLM } from "./llm";
import { cosine, tokens } from "./text";
import { getFeed, type StoryCard } from "./queries";

export interface AskResult { answer: string; citations: { n: number; id: number; headline: string; sources: string[] }[]; mode: "llm" | "retrieval" }

/** Retrieval: hybrid of embedding similarity (centroids) and keyword overlap, boosted by recency/importance. */
async function retrieve(question: string, k = 8): Promise<StoryCard[]> {
  const qTok = tokens(question);
  const [qEmb] = await embed([question], "RETRIEVAL_QUERY");
  const rows = await sql<{ id: string; centroid: number[] | null; headline: string; summary: unknown; tags: string[]; importance: number; last_updated: Date; source_count: number }[]>`
    select id, centroid, headline, summary, tags, importance, last_updated, source_count from clusters
    where last_updated > now() - interval '72 hours' and (source_count >= 1 or x_count >= 1)`;
  const generic = qTok.length === 0 || /\b(today|latest|top|biggest|happening|headlines|news)\b/i.test(question) && qTok.length <= 3;
  const scored = rows.map((r) => {
    const text = tokens(`${r.headline} ${JSON.stringify(r.summary ?? "")} ${r.tags.join(" ")}`);
    const set = new Set(text);
    const kw = qTok.length ? qTok.filter((t) => set.has(t)).length / qTok.length : 0;
    const sem = qEmb && r.centroid ? cosine(qEmb, r.centroid) : 0;
    const ageH = (Date.now() - new Date(r.last_updated).getTime()) / 3600e3;
    const prior = (r.importance / 10) * 0.25 + Math.log1p(r.source_count) * 0.08 - Math.min(ageH, 72) * 0.003;
    const score = generic ? prior + kw * 0.3 + sem * 0.3 : kw * 0.9 + sem * 1.1 + prior * 0.4;
    const relevant = generic || kw >= 0.34 || sem >= 0.62;
    return { id: Number(r.id), score: relevant ? score : 0 };
  });
  scored.sort((a, b) => b.score - a.score);
  const ids = scored.slice(0, k).filter((s) => s.score > 0.05).map((s) => s.id);
  if (!ids.length) return [];
  const stories = await getFeed({ ids, limit: k, full: true });
  return ids.map((id) => stories.find((s) => s.id === id)).filter(Boolean) as StoryCard[];
}

export async function askNews(question: string, history: { role: "user" | "assistant"; content: string }[] = [], langName = "English"): Promise<AskResult> {
  const stories = await retrieve(question + " " + history.filter((h) => h.role === "user").slice(-1).map((h) => h.content).join(" "));
  const citations = stories.map((s, i) => ({ n: i + 1, id: s.id, headline: s.headline, sources: s.sources.slice(0, 4).map((x) => x.name) }));
  if (!stories.length) return { answer: "I couldn't find anything about that in the last 72 hours of news Khabar has collected. Try different words, or ask about a broader topic.", citations: [], mode: "retrieval" };
  if (!hasLLM()) {
    return { answer: "Here are the most relevant stories I found:\n\n" + stories.map((s, i) => `- **${s.headline}** [${i + 1}]`).join("\n"), citations, mode: "retrieval" };
  }
  const context = stories.map((s, i) => {
    const sm = s.summary;
    return `[${i + 1}] ${s.headline} (${s.category}; ${s.source_count} outlets, ${s.x_count} X posts; updated ${new Date(s.last_updated).toISOString()})
${sm ? `TLDR: ${sm.tldr}\nFacts: ${sm.what_we_know.join(" | ")}${sm.unclear.length ? `\nUnclear: ${sm.unclear.join(" | ")}` : ""}` : s.snippet}
Sources: ${s.sources.slice(0, 5).map((x) => x.name).join(", ")}`;
  }).join("\n\n");
  const convo = history.slice(-4).map((h) => `${h.role === "user" ? "User" : "Khabar"}: ${h.content.slice(0, 600)}`).join("\n");
  const prompt = `You are Khabar's news assistant. Answer the user's question using ONLY the numbered news stories below (collected from news outlets and X in the last 72 hours). Current time: ${new Date().toISOString()} (readers are mostly in India, IST). Write the answer in ${langName}.

Rules:
- Cite every factual sentence with the story number in square brackets, like [2] or [1][3].
- If the stories don't answer the question, say so plainly; do not use outside knowledge for facts.
- Be concise: 2-6 sentences or a short bullet list. Neutral tone. Mention when something is unconfirmed.
- Plain text with optional "- " bullets and **bold**. No headings.

STORIES:
${context}

${convo ? `CONVERSATION SO FAR:\n${convo}\n\n` : ""}User question: ${question}`;
  try {
    const answer = await generate(prompt, { temperature: 0.2, timeoutMs: 25000 });
    // only show the stories the answer actually cites
    const used = new Set([...answer.matchAll(/\[(\d+)\]/g)].map((m) => Number(m[1])));
    const cited = citations.filter((c) => used.has(c.n));
    return { answer: answer.trim(), citations: cited.length ? cited : citations.slice(0, 3), mode: "llm" };
  } catch {
    return { answer: "The AI is busy right now, but these stories look relevant:\n\n" + stories.map((s, i) => `- **${s.headline}** [${i + 1}]`).join("\n"), citations, mode: "retrieval" };
  }
}
