"use client";
import { useEffect, useState } from "react";
import type { StorySummary } from "@/lib/types";
import { useFullStoryTranslation } from "./Translated";
import { track } from "@/lib/client";
import { useLang, useT } from "./I18n";
import { useSimpleLanguage } from "./A11yPanel";
import { Listen } from "./Listen";

function Skeleton() {
  return (
    <div className="space-y-3" aria-hidden>
      <div className="skeleton h-8 w-11/12" /><div className="skeleton h-8 w-9/12" />
      <div className="skeleton mt-6 h-40 w-full rounded-3xl" />
    </div>
  );
}

export function StoryBody({ id, headline, summary, fallback }: { id: number; headline: string; summary: StorySummary | null; fallback: string }) {
  const t = useT();
  const lang = useLang();
  const simple = useSimpleLanguage();
  const [eli5, setEli5] = useState(false);
  const tr = useFullStoryTranslation(id);
  const [showOriginal, setShowOriginal] = useState(false);

  useEffect(() => { setEli5(simple); }, [simple]);

  if (tr === undefined) return <div><p className="mb-3 text-sm text-muted" aria-live="polite">{t("translating")}</p><Skeleton /></div>;

  if (!summary) return <p className="text-lg leading-relaxed text-fg/75" lang={tr?.tldr ? lang.code : "en"}>{tr?.tldr || fallback}</p>;
  const s = tr?.summary && !showOriginal ? tr.summary : summary;
  const spoken = [tr?.headline && !showOriginal ? tr.headline : headline, eli5 ? s.eli5 : s.tldr, ...(eli5 ? [] : s.what_we_know), ...(eli5 || !s.why_it_matters ? [] : [s.why_it_matters])];

  return (
    <div className="space-y-6" lang={tr?.summary && !showOriginal ? lang.code : "en"}>
      <div className="flex flex-wrap items-center gap-3">
        <Listen parts={spoken} story />
        <div className="inline-flex rounded-full bg-[var(--s2)] p-1 text-sm" role="group" aria-label={t("simpleLanguage")}>
          {([[t("standard"), false], [t("eli5"), true]] as [string, boolean][]).map(([label, v]) => (
            <button key={label} type="button" aria-pressed={eli5 === v} onClick={() => { setEli5(v); if (v) track({ type: "eli5_toggle", cluster_id: id }); }}
              className={`morph state px-3.5 py-1.5 ${eli5 === v ? "bg-accent font-medium text-[var(--on-accent)]" : "text-muted hover:text-fg"}`}>{label}</button>
          ))}
        </div>
        {tr?.summary && (
          <button type="button" onClick={() => setShowOriginal((o) => !o)} className="text-xs text-muted underline-offset-2 hover:text-fg hover:underline">
            {showOriginal ? lang.native : `${t("translatedBy")} · ${t("showOriginal")}`}
          </button>
        )}
      </div>
      <p className="display text-[26px] leading-snug text-fg/95 md:text-[30px]">{eli5 ? s.eli5 : s.tldr}</p>
      {!eli5 && (
        <div className="grid gap-4 sm:grid-cols-2">
          <section className="rounded-[28px] bg-[var(--s1)] p-6 sm:col-span-2" aria-labelledby="wwk">
            <h2 id="wwk" className="font-mono text-[11px] font-semibold uppercase tracking-[.2em] text-accent">{t("whatWeKnow")}</h2>
            <ul className="mt-3 space-y-2.5">
              {s.what_we_know.map((w, i) => <li key={i} className="flex gap-2.5 leading-relaxed"><span aria-hidden className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />{w}</li>)}
            </ul>
          </section>
          {s.unclear.length > 0 && (
            <section className="rounded-[28px] bg-[var(--s1)] p-6" aria-labelledby="unc">
              <h2 id="unc" className="font-mono text-[11px] font-semibold uppercase tracking-[.2em] text-fg/75">{t("stillUnclear")}</h2>
              <ul className="mt-3 space-y-2.5 text-[15px]">
                {s.unclear.map((w, i) => <li key={i} className="flex gap-2.5 leading-relaxed"><span aria-hidden className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-fg/50" />{w}</li>)}
              </ul>
            </section>
          )}
          {s.why_it_matters && (
            <section aria-labelledby="wim" className={`rounded-[28px] bg-accent/[.08] p-6 ${s.unclear.length ? "" : "sm:col-span-2"}`}>
              <h2 id="wim" className="font-mono text-[11px] font-semibold uppercase tracking-[.2em] text-accent">{t("whyItMatters")}</h2>
              <p className="mt-3 text-[17px] leading-relaxed">{s.why_it_matters}</p>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
