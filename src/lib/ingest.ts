import { refreshTodayLine } from "./today";
import { enrichImages, fillMissingImages } from "./ogimage";
import { ensureSchema, sql } from "./db";
import { memGet, memSet, revalidateFeedCache } from "./cache";
import { COMMUNITY_SOURCES, RSS_SOURCES } from "./sources";
import { fetchRss } from "./fetchers/rss";
import { fetchBluesky, fetchHN, fetchReddit } from "./fetchers/community";
import { fetchX } from "./fetchers/x";
import { embed, llmStats } from "./llm";
import { addToCentroid, compact, loadActiveClusters, mergeSig, refreshClusterStats, similarity, type ActiveCluster } from "./cluster";
import { summarizePending } from "./summarize";
import { refreshTrust } from "./trust/run";
import { titleKey, tokens, truncate } from "./text";
import type { RawItem } from "./types";

const MATCH = 0.86;

export async function runIngest(trigger = "cron") {
  await ensureSchema();
  const t0 = Date.now();
  // simple lock: skip if another run started in the last 4 minutes and hasn't finished
  const running = await sql`select id from ingest_runs where finished_at is null and started_at > now() - interval '4 minutes' limit 1`;
  if (running.length) return { skipped: true, reason: "another run in progress" };
  const [run] = await sql<{ id: string }[]>`insert into ingest_runs (trigger) values (${trigger}) returning id`;
  const errors: string[] = [];
  const perSource: Record<string, number> = {};
  llmStats.calls = 0; llmStats.failures = 0; llmStats.embedCalls = 0;

  try {
    // 1) Fetch everything in parallel
    const tasks: Promise<RawItem[]>[] = [
      ...[...RSS_SOURCES].map((s) => fetchRss(s).then((r) => ((perSource[s.id] = r.length), r)).catch((e) => { errors.push(`${s.id}: ${e.message}`); perSource[s.id] = 0; return []; })),
      ...COMMUNITY_SOURCES.map((s) => (s.kind === "hn" ? fetchHN(s) : fetchReddit(s)).then((r) => ((perSource[s.id] = r.length), r)).catch((e) => { errors.push(`${s.id}: ${e.message}`); perSource[s.id] = 0; return []; })),
      fetchBluesky().then((r) => ((perSource["bluesky"] = r.length), r)).catch((e) => { errors.push(`bluesky: ${e.message}`); return []; }),
      fetchX().then((r) => {
        perSource["x"] = r.items.length;
        for (const [k, v] of Object.entries(r.strategyCounts)) perSource[`x:${k}`] = v;
        if (!r.items.length) errors.push(...r.errors.slice(0, 6));
        return r.items;
      }).catch((e) => { errors.push(`x: ${e.message}`); return []; }),
    ];
    const fetched = (await Promise.all(tasks)).flat();
    const tFetch = Date.now() - t0;

    // 2) Filter & dedupe inside the batch
    const now = Date.now();
    const seen = new Set<string>();
    const fresh = fetched.filter((i) => {
      const age = now - i.publishedAt.getTime();
      if (age > 48 * 3600e3 || age < -3600e3) return false;
      // same URL, or the same outlet carrying the same headline in two feeds
      const sameOutlet = `${i.sourceDomain}|${titleKey(i.title)}`;
      if (seen.has(i.url) || seen.has(sameOutlet)) return false;
      seen.add(i.url);
      seen.add(sameOutlet);
      return true;
    });
    const existing = fresh.length
      ? new Set((await sql<{ url: string }[]>`select url from items where url = any(${fresh.map((f) => f.url)})`).map((r) => r.url))
      : new Set<string>();
    const newItems = fresh.filter((i) => !existing.has(i.url)).sort((a, b) => a.publishedAt.getTime() - b.publishedAt.getTime());

    // 3) Embed new items (batched, free tier)
    const embs = await embed(newItems.map((i) => `${i.title}. ${truncate(i.snippet, 300)}`));

    // 4) Cluster: exact headline key first, then semantic/lexical similarity against the active clusters this batch could join
    const keys = newItems.map((i) => titleKey(i.title));
    const keyRows = keys.length
      ? await sql<{ title_key: string; cluster_id: string }[]>`select distinct on (title_key) title_key, cluster_id from items where title_key = any(${keys}) and cluster_id is not null and published_at > now() - interval '48 hours'`
      : [];
    const keyMap = new Map(keyRows.map((r) => [r.title_key, Number(r.cluster_id)]));
    const itemToks = newItems.map((it) => tokens(`${it.title} ${it.sourceKind === "x" ? it.snippet : ""}`));
    const active = newItems.length ? await loadActiveClusters([...new Set(itemToks.flat())], [...new Set(keyMap.values())]) : [];
    const byId = new Map(active.map((c) => [c.id, c]));
    const touched = new Set<number>();
    let created = 0, joined = 0;

    for (let idx = 0; idx < newItems.length; idx++) {
      const it = newItems[idx];
      const emb = embs[idx];
      const toks = itemToks[idx];
      let target: ActiveCluster | undefined;
      const k = keys[idx];
      if (k.split(" ").length >= 4 && keyMap.has(k)) target = byId.get(keyMap.get(k)!);
      if (!target) {
        let best = 0;
        for (const c of active) {
          const s = similarity(toks, emb, c);
          if (s > best) { best = s; target = c; }
        }
        if (best < MATCH) target = undefined;
      }
      if (!target) {
        const [row] = await sql<{ id: string }[]>`insert into clusters (headline, original_headline, category, importance, first_seen, last_updated, image)
          values (${it.title}, ${it.title}, ${it.hint ?? "India"}, ${it.sourceKind === "x" ? 3 : 4}, ${it.publishedAt}, ${it.publishedAt}, ${it.image ?? null}) returning id`;
        target = { id: Number(row.id), centroid: null, n: 0, sig: [] };
        active.unshift(target);
        byId.set(target.id, target);
        created++;
      } else joined++;
      addToCentroid(target, emb);
      target.sig = mergeSig(target.sig, toks);
      if (k) keyMap.set(k, target.id);
      touched.add(target.id);
      // items.embedding is never read (clustering & Ask use clusters.centroid); store NULL to save storage and WAL I/O.
      await sql`insert into items (url, title, snippet, source_name, source_domain, source_kind, author, image, published_at, engagement, title_key, embedding, cluster_id)
        values (${it.url}, ${it.title}, ${it.snippet}, ${it.sourceName}, ${it.sourceDomain}, ${it.sourceKind}, ${it.author ?? null}, ${it.image ?? null},
          ${it.publishedAt}, ${it.engagement ?? 0}, ${k}, ${null}, ${target.id})
        on conflict (url) do nothing`;
    }
    for (const id of touched) {
      const c = byId.get(id)!;
      await sql`update clusters set centroid = ${compact(c.centroid)}, token_sig = ${c.sig.join(" ")} where id = ${id}`;
    }
    await refreshClusterStats([...touched]);
    // 4b) Photos for top stories whose feeds carried none
    const imagesFound = (await enrichImages(15, Date.now() + 5000).catch(() => 0)) + (await fillMissingImages(40, Date.now() + 4000).catch(() => 0));

    // 5) Summarise changed clusters within the remaining time budget
    const budgetEnd = t0 + Number(process.env.INGEST_BUDGET_MS || 40000);
    const sum = await summarizePending({ deadline: budgetEnd });
    for (const id of sum.summarizedIds ?? []) touched.add(id);

    // 5b) Refresh the front page's "today in one line" (hourly, cheap)
    if (Date.now() < budgetEnd + 4000) await refreshTodayLine().catch((e) => errors.push(`todayline: ${(e as Error).message.slice(0, 120)}`));

    // 5c) Trust engine: rescore every active story, fact-check the most important ones
    // Full rescore at most hourly; in between only the stories this run touched (keeps database transfer low).
    const [fullAt] = await sql<{ updated_at: Date }[]>`select updated_at from kv_cache where key = 'trust_full'`;
    const fullDue = !fullAt || Date.now() - new Date(fullAt.updated_at).getTime() > 60 * 60e3;
    if (fullDue) await sql`insert into kv_cache (key, value, updated_at) values ('trust_full', '{}'::jsonb, now()) on conflict (key) do update set updated_at = now()`;
    const trust = (!fullDue && !touched.size) ? { scored: 0, factchecked: 0, factcheckError: null as string | null } : await refreshTrust({ ids: fullDue ? undefined : [...touched], deadline: Math.max(Date.now() + 3000, budgetEnd + 6000) }).catch((e) => { errors.push(`trust: ${(e as Error).message.slice(0, 120)}`); return { scored: 0, factchecked: 0, factcheckError: null as string | null }; });
    if (trust.factcheckError) errors.push(`factcheck: ${trust.factcheckError}`);

    // 6) Housekeeping: prune all time-series & cache tables by retention window so Aiven's 1 GB disk stays small.
    await sql`delete from items where published_at < now() - interval '7 days'`;
    await sql`delete from clusters where last_updated < now() - interval '7 days'`;
    await sql`delete from translations where not exists (select 1 from clusters c where c.id = translations.cluster_id)`;
    await sql`delete from events where ts < now() - interval '35 days'`;
    await sql`delete from ingest_runs where started_at < now() - interval '14 days'`;
    await sql`delete from kv_cache where key not like 'ui:%' and (
      ((key like 'wx2:%' or key like 'local:%') and updated_at < now() - interval '2 days')
      or ((key like 'tr:%:trust:%' or key like 'tr:%:today:%' or key like 'otd2:%') and updated_at < now() - interval '7 days')
      or updated_at < now() - interval '35 days'
    )`;

    const stats = {
      fetched: fetched.length, fresh: fresh.length, new_items: newItems.length, clusters_created: created, items_joined: joined,
      summarized: sum.summarized, summarize_failed: sum.failed, llm_calls: llmStats.calls, embed_calls: llmStats.embedCalls,
      llm_provider: llmStats.provider || null, per_source: perSource, images_found: imagesFound, trust_scored: trust.scored, factchecked: trust.factchecked, factcheck_error: trust.factcheckError, fetch_ms: tFetch, total_ms: Date.now() - t0,
    };
    if ("errors" in sum && sum.errors?.length) errors.push(...sum.errors.map((e) => `summarize: ${e}`));
    await sql`update ingest_runs set finished_at = now(), ok = true, stats = ${sql.json(stats as never)}, errors = ${sql.json(errors.slice(0, 40) as never)} where id = ${run.id}`;
    revalidateFeedCache();
    return { ok: true, ...stats, errors: errors.slice(0, 40) };
  } catch (e) {
    errors.push(`fatal: ${(e as Error).message}`);
    await sql`update ingest_runs set finished_at = now(), ok = false, errors = ${sql.json(errors as never)}, stats = ${sql.json({ per_source: perSource, total_ms: Date.now() - t0 } as never)} where id = ${run.id}`;
    throw e;
  }
}

/**
 * True if the newest run is older than `minutes` — used for lazy refresh on page views.
 * Never caches `true`: returns `true` at most once per 2 minutes per instance so concurrent visitors
 * cannot spawn a thundering herd of background `runIngest("lazy")` jobs.
 */
export async function isStale(minutes = 12) {
  const key = `ingest:stale:${minutes}`;
  if (memGet<boolean>(key, 2 * 60e3) === false) return false;
  await ensureSchema();
  const [r] = await sql<{ last: Date | null }[]>`select max(started_at) as last from ingest_runs`;
  const stale = !r?.last || Date.now() - new Date(r.last).getTime() > minutes * 60e3;
  // Arm a 2-min cooldown on this instance either way (fresh -> skip re-query; stale -> trigger once, then wait).
  memSet(key, false);
  return stale;
}
