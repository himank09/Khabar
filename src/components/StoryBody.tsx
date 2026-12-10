"use client";
import { useState } from "react";
import type { StorySummary } from "@/lib/types";
import { track } from "@/lib/client";

export function StoryBody({ id, summary, fallback }: { id: number; summary: StorySummary | null; fallback: string }) {
  const [eli5, setEli5] = useState(false);
  if (!summary) return <p className="text-lg leading-relaxed text-muted">{fallback}</p>;
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <p className="font-serif text-xl leading-relaxed">{eli5 ? summary.eli5 : summary.tldr}</p>
      </div>
      <div className="inline-flex rounded-full border border-line bg-card p-0.5 text-sm">
        {[["Standard", false], ["Explain like I'm 12", true]].map(([label, v]) => (
          <button key={String(label)} onClick={() => { setEli5(v as boolean); if (v) track({ type: "eli5_toggle", cluster_id: id }); }}
            className={`rounded-full px-3 py-1 transition ${eli5 === v ? "bg-fg text-bg" : "text-muted hover:text-fg"}`}>{label as string}</button>
        ))}
      </div>
      {!eli5 && (
        <div className="grid gap-4 sm:grid-cols-2">
          <section className="rounded-2xl border border-line bg-card p-5 sm:col-span-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">What we know</h3>
            <ul className="mt-3 space-y-2.5">
              {summary.what_we_know.map((w, i) => <li key={i} className="flex gap-2.5 leading-relaxed"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />{w}</li>)}
            </ul>
          </section>
          {summary.unclear.length > 0 && (
            <section className="rounded-2xl border border-line bg-card p-5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400">Still unclear</h3>
              <ul className="mt-3 space-y-2.5 text-[15px]">
                {summary.unclear.map((w, i) => <li key={i} className="flex gap-2.5 leading-relaxed"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" />{w}</li>)}
              </ul>
            </section>
          )}
          {summary.why_it_matters && (
            <section className={`rounded-2xl bg-accent-soft p-5 ${summary.unclear.length ? "" : "sm:col-span-2"}`}>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-accent">Why it matters</h3>
              <p className="mt-3 leading-relaxed">{summary.why_it_matters}</p>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
