/**
 * Khabar Trust Engine — an explainable, signal-based verification model.
 *
 * Inspired by X's Community Notes "bridging" idea: a claim earns trust not from how MANY sources repeat it,
 * but from agreement between sources that are INDEPENDENT and DIFFERENT (ownership, type, geography).
 * Every signal is scored 0..1, combined in a logistic model, and returned with a human-readable reason so
 * the UI can show "why this rating".
 */
import { outletMeta, X_PRIMARY, X_WIRE } from "./outlets";

export type TrustLabel = "verified" | "likely_true" | "developing" | "unverified" | "disputed" | "likely_false" | "false";

export interface TrustItem { source_domain: string; source_name: string; source_kind: string; author: string | null; title: string; title_key: string; published_at: Date | string }
export interface ClaimCheck { claim: string; support: number; contradict: number }
export interface LlmTrust { claims?: ClaimCheck[]; sensationalism?: number; primary_evidence?: boolean; contested?: boolean }
export interface FactCheckHit { claim: string; rating: string; publisher: string; url: string; verdict: -1 | -0.5 | 0 | 0.5 | 1; match: number }

export interface Signal { key: string; name: string; value: number; impact: number; detail: string }
export interface TrustResult {
  label: TrustLabel;
  score: number; // 0..100
  confidence: "low" | "medium" | "high";
  headline: string; // one-line reason
  signals: Signal[];
  independent_groups: string[];
  computed_at: string;
  version: number;
}

export { LABEL_TEXT } from "./labels";

const SENSATIONAL = /\b(shocking|shock|you won'?t believe|viral|explosive|bombshell|slams|destroys|exposed|horrific|massive|mind-?blowing|outrage|!!|breaking:?\s*!)\b/i;
const HEDGE = /\b(allegedly|reportedly|claims?|unconfirmed|rumou?rs?|purportedly|sources said|speculat)/i;

const sig = (x: number) => 1 / (1 + Math.exp(-x));
const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));

export function computeTrust(input: { items: TrustItem[]; firstSeen: Date | string; llm?: LlmTrust | null; factcheck?: FactCheckHit[] | null; now?: number }): TrustResult {
  const now = input.now ?? Date.now();
  const ageH = Math.max(0, (now - new Date(input.firstSeen).getTime()) / 3600e3);
  const items = input.items;

  // ---- 1. Independent corroboration (ownership-deduplicated, credibility-weighted) ----
  const groups = new Map<string, { cred: number; type: string; geo: string }>();
  const wireKeys = new Set<string>();
  let syndicated = 0;
  for (const it of items) {
    let m = outletMeta(it.source_domain, it.source_name);
    if (it.source_kind === "x" && it.author && X_WIRE.has(it.author)) m = { ...m, group: it.author.slice(1), type: "wire", cred: 0.85 };
    if (it.source_kind === "x" && it.author && X_PRIMARY.has(it.author)) m = { ...m, group: "Govt of India", type: "official", cred: 0.9 };
    if (m.type === "social" || m.type === "community") continue;
    // identical headline keys across outlets = syndicated wire copy → counts once
    if (it.title_key && it.title_key.split(" ").length >= 5) {
      if (wireKeys.has(it.title_key)) { syndicated++; continue; }
      wireKeys.add(it.title_key);
    }
    const prev = groups.get(m.group);
    if (!prev || prev.cred < m.cred) groups.set(m.group, { cred: m.cred, type: m.type, geo: m.geo });
  }
  const G = groups.size;
  const credSum = [...groups.values()].reduce((a, g) => a + g.cred, 0);
  const corroboration = 1 - Math.exp(-credSum / 1.6); // 1 strong outlet ≈ .45, 3 ≈ .8, 5 ≈ .93
  const topCred = Math.max(0, ...[...groups.values()].map((g) => g.cred));

  // ---- 2. Bridging diversity (types × geographies) ----
  const types = new Set([...groups.values()].map((g) => g.type));
  const geos = new Set([...groups.values()].map((g) => g.geo));
  const diversity = G < 2 ? 0 : clamp((types.size - 1) / 3 + (geos.size - 1) * 0.35);

  // ---- 3. Primary evidence ----
  const hasOfficial = [...groups.values()].some((g) => g.type === "official");
  const hasWire = [...groups.values()].some((g) => g.type === "wire");
  const primary = clamp((hasOfficial ? 0.7 : 0) + (hasWire ? 0.4 : 0) + (input.llm?.primary_evidence ? 0.4 : 0));

  // ---- 4. Cross-source consistency (LLM claim matrix) ----
  const claims = input.llm?.claims ?? [];
  let sup = 0, con = 0;
  for (const c of claims) { sup += Math.max(0, c.support || 0); con += Math.max(0, c.contradict || 0); }
  const consistency = claims.length && sup + con > 0 ? clamp(sup / (sup + con * 1.5)) : 0.8; // neutral prior
  const contested = Boolean(input.llm?.contested) || (con > 0 && con >= sup * 0.5);

  // ---- 5. Language risk ----
  const titles = items.map((i) => i.title).join(" \n ");
  const lexSens = Math.min(1, (titles.match(new RegExp(SENSATIONAL, "gi"))?.length ?? 0) / Math.max(2, items.length));
  const hedge = HEDGE.test(titles) ? 0.3 : 0;
  const sensational = clamp(Math.max(input.llm?.sensationalism ?? 0, lexSens) * 0.8 + hedge * 0.5);

  // ---- 6. Origin risk ----
  const socialOnly = G === 0;
  const fromKnownNewsroomX = items.some((i) => i.source_kind === "x"); // our X list is newsrooms/officials only
  const originRisk = socialOnly ? clamp((fromKnownNewsroomX ? 0.25 : 0.55) + Math.min(ageH, 12) / 24) : 0;

  // ---- 7. External fact-checks (Google Fact Check Tools / IFCN publishers) ----
  const fcs = (input.factcheck ?? []).filter((f) => f.match >= 0.45).sort((a, b) => b.match - a.match);
  const fc = fcs[0];
  const fcVerdict = fc ? fc.verdict * clamp(fc.match * 1.3) : 0;

  // ---- 8. Recency: young stories haven't had time to be picked up ----
  const youth = clamp(1 - ageH / 3); // 1 at t=0, 0 after 3h

  // ---- Combine (logistic) ----
  const z =
    -1.6 +
    3.0 * corroboration +
    0.9 * diversity +
    0.8 * primary +
    1.4 * (consistency - 0.75) -
    1.6 * sensational * (1 - corroboration) -
    2.2 * originRisk +
    3.0 * fcVerdict +
    0.6 * youth * (1 - corroboration); // don't punish brand-new stories too hard
  const score = Math.round(100 * sig(z));

  // ---- Label rules (score + hard overrides) ----
  let label: TrustLabel;
  if (fc && fc.verdict <= -1 && fc.match >= 0.6) label = "false";
  else if ((fc && fc.verdict < 0 && fc.match >= 0.45) || (socialOnly && ageH > 8 && sensational > 0.55) || (con > sup && G >= 2)) label = "likely_false";
  else if (contested && G >= 2) label = "disputed";
  else if (score >= 78 && (G >= 3 || (G >= 2 && topCred >= 0.95) || (hasOfficial && G >= 2))) label = "verified";
  else if (score >= 60 && G >= 2) label = "likely_true";
  else if (ageH < 3) label = "developing";
  else label = "unverified";

  const confidence: TrustResult["confidence"] = G >= 4 || fc ? "high" : G >= 2 ? "medium" : "low";

  const pct = (x: number) => Math.round(x * 100);
  const signals: Signal[] = [
    { key: "corroboration", name: "Independent corroboration", value: corroboration, impact: 3.0 * corroboration,
      detail: G ? `${G} independent newsroom group${G > 1 ? "s" : ""} (${[...groups.keys()].slice(0, 5).join(", ")})${syndicated ? `; ${syndicated} syndicated cop${syndicated > 1 ? "ies" : "y"} counted once` : ""}.` : "No newsroom has reported this yet." },
    { key: "diversity", name: "Bridging diversity", value: diversity, impact: 0.9 * diversity,
      detail: G >= 2 ? `Agreement across ${types.size} outlet type${types.size > 1 ? "s" : ""} (${[...types].join(", ")}) and ${geos.size > 1 ? "Indian + international" : geos.has("IN") ? "Indian" : "international"} newsrooms.` : "Needs at least two independent groups." },
    { key: "primary", name: "Primary evidence", value: primary, impact: 0.8 * primary,
      detail: [hasOfficial && "official/government source present", hasWire && "wire agency report present", input.llm?.primary_evidence && "reports cite documents, data or on-record statements"].filter(Boolean).join("; ") || "No official source, wire report or on-record evidence found." },
    { key: "consistency", name: "Cross-source consistency", value: consistency, impact: 1.4 * (consistency - 0.75),
      detail: claims.length ? `${claims.length} key claim${claims.length > 1 ? "s" : ""} checked across reports: ${sup} supporting, ${con} contradicting mentions.` : "Not enough reports to compare claims." },
    { key: "language", name: "Sensational language", value: sensational, impact: -1.6 * sensational * (1 - corroboration),
      detail: sensational > 0.4 ? "Headlines use sensational or hedged wording (\"reportedly\", \"viral\"…)." : "Measured, factual wording." },
    { key: "origin", name: "Origin risk", value: originRisk, impact: -2.2 * originRisk,
      detail: socialOnly ? `Only on ${fromKnownNewsroomX ? "X (from a newsroom/official account)" : "social or community sites"} for ${ageH < 1 ? "<1" : Math.round(ageH)}h with no newsroom pickup.` : "Reported by at least one newsroom." },
    { key: "factcheck", name: "Fact-checker match", value: fc ? (fc.verdict + 1) / 2 : 0.5, impact: 3.0 * fcVerdict,
      detail: fc ? `${fc.publisher} rated a matching claim “${fc.rating}”.` : "No matching fact-check found." },
    { key: "recency", name: "Recency allowance", value: youth, impact: 0.6 * youth * (1 - corroboration),
      detail: ageH < 3 ? `First seen ${Math.round(ageH * 60)} min ago; corroboration usually takes 1–3h.` : "Old enough that pickup would be expected." },
  ];

  const top = [...signals].sort((a, b) => Math.abs(b.impact) - Math.abs(a.impact))[0];
  const headline =
    label === "false" ? `Fact-checkers rated this false (${fc?.publisher}).` :
    label === "likely_false" ? (fc ? `A fact-checker disputes a matching claim.` : con > sup ? "Credible outlets contradict the core claim." : "Sensational claim circulating only on social media with no newsroom pickup.") :
    label === "disputed" ? "Sources disagree on key facts." :
    label === "verified" ? `Confirmed by ${G} independent newsroom groups.` :
    label === "likely_true" ? `Reported by ${G} independent groups; awaiting wider confirmation.` :
    label === "developing" ? "Just breaking: too early for independent confirmation." :
    `Driven mainly by: ${top.name.toLowerCase()}.`;

  return { label, score, confidence, headline, signals, independent_groups: [...groups.keys()], computed_at: new Date(now).toISOString(), version: 1 };
}
