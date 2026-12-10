import type { TrustResult, LlmTrust, FactCheckHit } from "@/lib/trust/engine";
import { serverT } from "@/lib/i18n-server";
import { translateTexts } from "@/lib/translate";

// One palette: muted green for good, amber for in-between, muted red for bad.
const TONE: Record<string, string> = {
  verified: "text-[var(--t-ok)]", likely_true: "text-[var(--t-ok)]", developing: "text-[var(--t-dev)]",
  unverified: "text-fg/80", disputed: "text-[var(--t-dev)]", likely_false: "text-[var(--t-false)]", false: "text-[var(--t-false)]",
};

/** "Why this rating": the trust engine's score with every signal's contribution, the claim matrix and fact-checks. */
export async function TrustPanel({ id, trust, llm, factcheck, wide = false }: { id: number; trust: TrustResult | null | undefined; llm?: LlmTrust | null; factcheck?: FactCheckHit[] | null; wide?: boolean }) {
  if (!trust) return null;
  const { t, lang } = await serverT();
  // The engine writes its explanations in English: show them in the reader's language (cached; never blocks the page).
  if (lang.code !== "en") {
    const src = [trust.headline, ...trust.signals.flatMap((s) => [s.name, s.detail]), ...(llm?.claims ?? []).map((c) => c.claim)];
    const out = await translateTexts(src, lang.code, `trust:${id}:${trust.score}:${src.length}`, 3 * 24 * 3600e3, { wait: false }).catch(() => src);
    let i = 0;
    trust = { ...trust, headline: out[i++], signals: trust.signals.map((s) => ({ ...s, name: out[i++], detail: out[i++] })) };
    if (llm?.claims) llm = { ...llm, claims: llm.claims.map((c) => ({ ...c, claim: out[i++] })) };
  }
  const max = Math.max(...trust.signals.map((s) => Math.abs(s.impact)), 0.5);
  return (
    <section id="why" aria-labelledby="why-rating" className={`scroll-mt-24 rounded-[28px] bg-[var(--s2)] ${wide ? "p-6 md:p-8" : "p-5"}`}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="why-rating" className={wide ? "display text-3xl" : "font-mono text-[10px] uppercase tracking-[.2em] text-muted"}>{t("whyRating")}</h2>
        <span className="text-xs text-muted">{trust.confidence} {t("confidence")}</span>
      </div>
      <div className="mt-3 flex items-end gap-3">
        <span className={`display text-5xl leading-none ${TONE[trust.label]}`}>{trust.score}</span>
        <div>
          <div className={`text-sm font-semibold ${TONE[trust.label]}`}>{t(`trust.${trust.label}`)}</div>
          <div className="text-xs text-muted">{t("trustScore")}</div>
        </div>
      </div>
      <p className="mt-3 text-sm">{trust.headline}</p>
      <ul className={`mt-5 ${wide ? "grid gap-x-8 gap-y-4 sm:grid-cols-2" : "space-y-3"}`} aria-label="Signals">
        {trust.signals.map((s) => (
          <li key={s.key}>
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-medium">{s.name}</span>
              <span className={`tabular-nums ${s.impact >= 0 ? "text-[var(--t-ok)]" : "text-[var(--t-false)]"}`} aria-label={`${s.impact >= 0 ? "raises" : "lowers"} score`}>
                {s.impact >= 0 ? "+" : "−"}{Math.abs(s.impact).toFixed(2)}
              </span>
            </div>
            <div className="relative mt-1 h-1.5 overflow-hidden rounded-full bg-white/10" aria-hidden>
              <div className={`absolute inset-y-0 ${s.impact >= 0 ? "left-1/2 bg-[var(--t-ok)]/80" : "right-1/2 bg-[var(--t-false)]/80"}`} style={{ width: `${(Math.abs(s.impact) / max) * 50}%` }} />
              <div className="absolute inset-y-0 left-1/2 w-px bg-white/30" />
            </div>
            <p className="mt-1 text-xs leading-relaxed text-muted">{s.detail}</p>
          </li>
        ))}
      </ul>
      {!!llm?.claims?.length && (
        <div className="mt-5">
          <h3 className="font-mono text-[10px] uppercase tracking-[.2em] text-muted">{t("claimsChecked")}</h3>
          <ul className="mt-2 space-y-2 text-sm">
            {llm.claims.map((c, i) => (
              <li key={i} className="flex items-start justify-between gap-3">
                <span>{c.claim}</span>
                <span className="shrink-0 text-xs tabular-nums text-muted"><span className="text-[var(--t-ok)]">{c.support}✓</span> {c.contradict > 0 && <span className="text-[var(--t-false)]">{c.contradict}✗</span>}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {!!factcheck?.length && (
        <div className="mt-5">
          <h3 className="font-mono text-[10px] uppercase tracking-[.2em] text-muted">{t("factChecks")}</h3>
          <ul className="mt-2 space-y-2 text-sm">
            {factcheck.map((f) => (
              <li key={f.url}><a href={f.url} target="_blank" rel="noopener noreferrer" className="hover:underline"><b>{f.publisher}</b>: “{f.rating}”: <span className="text-muted">{f.claim}</span></a></li>
            ))}
          </ul>
        </div>
      )}
      <a href="https://github.com/himank09/khabar/blob/main/docs/verification.md" target="_blank" rel="noopener noreferrer" className="mt-5 inline-block text-xs text-muted underline-offset-2 hover:underline">{t("howVerify")} →</a>
    </section>
  );
}
