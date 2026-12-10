/** Google Fact Check Tools API (free key). Aggregates ClaimReview from IFCN fact-checkers (Alt News, BOOM, PIB Fact Check, Reuters…). */
import { tokens, overlap } from "../text";
import type { FactCheckHit } from "./engine";

function verdictOf(rating: string): FactCheckHit["verdict"] {
  const r = rating.toLowerCase();
  if (/(^|\b)(false|fake|incorrect|wrong|pants on fire|fabricated|hoax|scam|baseless|not true|misattributed)\b/.test(r)) return -1;
  if (/(misleading|partly false|partially false|mostly false|missing context|exaggerat|out of context|altered|edited|satire)/.test(r)) return -0.5;
  if (/(mostly true|half true|partly true)/.test(r)) return 0.5;
  if (/(^|\b)(true|correct|accurate|verified)\b/.test(r)) return 1;
  return 0;
}

export async function searchFactChecks(query: string): Promise<FactCheckHit[]> {
  const key = process.env.GOOGLE_FACTCHECK_KEY || process.env.GEMINI_API_KEY;
  if (!key) return [];
  const u = `https://factchecktools.googleapis.com/v1alpha1/claims:search?query=${encodeURIComponent(query.slice(0, 200))}&maxAgeDays=60&pageSize=5&key=${key}`;
  const res = await fetch(u, { signal: AbortSignal.timeout(5000), cache: "no-store" });
  if (!res.ok) {
    // Keep a short reason (status + Google's error code/message), never the key.
    const body = (await res.text().catch(() => "")).split(key).join("***");
    let why = body.slice(0, 160);
    try { const j = JSON.parse(body); why = [j.error?.status, j.error?.details?.[0]?.reason, j.error?.message].filter(Boolean).join(" · ").slice(0, 200); } catch {}
    throw new Error(`factcheck HTTP ${res.status}: ${why}`);
  }
  const data = await res.json();
  const q = tokens(query);
  const hits: FactCheckHit[] = [];
  for (const c of data.claims ?? []) {
    const review = c.claimReview?.[0];
    if (!review) continue;
    const match = overlap(q, tokens(`${c.text} ${review.title ?? ""}`));
    hits.push({ claim: String(c.text).slice(0, 300), rating: review.textualRating ?? "", publisher: review.publisher?.name ?? review.publisher?.site ?? "Fact-checker", url: review.url, verdict: verdictOf(review.textualRating ?? ""), match });
  }
  return hits.sort((a, b) => b.match - a.match).slice(0, 3);
}
