import { sql } from "../db";
import { computeTrust, type FactCheckHit, type LlmTrust, type TrustItem } from "./engine";
import { searchFactChecks } from "./factcheck";

let factcheckDisabledUntil = 0;
let lastError = "";

/** Recompute trust for recently active stories (cheap, deterministic) and refresh fact-check lookups for the top few. */
export async function refreshTrust(opts: { ids?: number[]; factcheckBudget?: number; deadline?: number } = {}) {
  const { factcheckBudget = 6, deadline = Date.now() + 8000 } = opts;
  const targeted = Boolean(opts.ids?.length);
  // On the hourly sweep, only pull clusters whose trust can actually still change:
  // unscored, still labeled developing, summarized after last trust compute, within the 3h youth window (+1h),
  // social-only within the 12h originRisk window (+1h), or high-importance stories due for a 6h fact-check refresh.
  const clusters = await sql<{ id: string; first_seen: Date; trust_llm: LlmTrust | null; factcheck: FactCheckHit[] | null; factcheck_at: Date | null; headline: string; importance: number }[]>`
    select id, first_seen, trust_llm, factcheck, factcheck_at, headline, importance
    from clusters
    where ${targeted
      ? sql`id = any(${opts.ids!})`
      : sql`last_updated > now() - interval '48 hours' and (
          trust is null
          or trust->>'label' = 'developing'
          or (summarized_at is not null and (trust->>'computed_at' is null or (trust->>'computed_at')::timestamptz < summarized_at))
          or first_seen > now() - interval '4 hours'
          or (source_count = 0 and first_seen > now() - interval '13 hours')
          or (importance >= 5 and (factcheck_at is null or factcheck_at < now() - interval '6 hours'))
        )`}
    order by importance desc, last_updated desc limit 200`;
  if (!clusters.length) return { scored: 0, factchecked: 0, factcheckError: null as string | null };
  const ids = clusters.map((c) => Number(c.id));
  const items = await sql<(TrustItem & { cluster_id: string })[]>`
    select cluster_id, source_domain, source_name, source_kind, author, title, title_key, published_at from items where cluster_id = any(${ids})`;
  const byId = new Map<number, TrustItem[]>();
  for (const it of items) { const k = Number(it.cluster_id); if (!byId.has(k)) byId.set(k, []); byId.get(k)!.push(it); }

  // fact-check lookups: most important stories first, at most every 6h per story
  let factchecked = 0;
  let factcheckError: string | null = null;
  if (Date.now() <= factcheckDisabledUntil) factcheckError = `paused after an earlier error: ${lastError}`;
  else {
    for (const c of clusters) {
      if (factchecked >= factcheckBudget || Date.now() > deadline) break;
      if (c.importance < 5 || (c.factcheck_at && Date.now() - new Date(c.factcheck_at).getTime() < 6 * 3600e3)) continue;
      try {
        const hits = await searchFactChecks(c.headline);
        c.factcheck = hits;
        await sql`update clusters set factcheck = ${sql.json(hits as never)}, factcheck_at = now() where id = ${Number(c.id)}`;
        factchecked++;
      } catch (e) {
        lastError = factcheckError = (e as Error).message.slice(0, 240);
        factcheckDisabledUntil = Date.now() + 60 * 60e3; // API not enabled / quota — back off for an hour
        break;
      }
    }
  }

  let scored = 0;
  for (const c of clusters) {
    const cid = Number(c.id);
    const its = byId.get(cid);
    if (!its?.length) continue;
    const t = computeTrust({ items: its, firstSeen: c.first_seen, llm: c.trust_llm, factcheck: c.factcheck });
    await sql`update clusters set trust = ${sql.json(t as never)} where id = ${cid}`;
    scored++;
  }
  return { scored, factchecked, factcheckError };
}
