"use client";
import { useState } from "react";
import type { StorySummary } from "@/lib/types";
import { track } from "@/lib/client";

export function StoryBody({ id, summary, fallback }: { id: number; summary: StorySummary | null; fallback: string }) {
  const [eli5, setEli5] = useState(false);
  if (!summary) return <p className="text-lg leading-relaxed text-fg/70">{fallback}</p>;
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <p className="display text-[26px] leading-snug text-fg/95 md:text-[30px]">{eli5 ? summary.eli5 : summary.tldr}</p>
      </div>
      <div className="glass inline-flex rounded-full p-1 text-sm">
        {[["Standard", false], ["Explain like I'm 12", true]].map(([label, v]) => (
          <button key={String(label)} onClick={() => { setEli5(v as boolean); if (v) track({ type: "eli5_toggle", cluster_id: id }); }}
            className={`rounded-full px-3 py-1 transition ${eli5 === v ? "bg-fg text-[#07060c] font-medium" : "text-muted hover:text-fg"}`}>{label as string}</button>
        ))}
      </div>
      {!eli5 && (
        <div className="grid gap-4 sm:grid-cols-2">
          <section className="glass rounded-3xl p-6 sm:col-span-2">
            <h3 className="font-mono text-[10px] font-semibold uppercase tracking-[.2em] text-emerald-300">What we know</h3>
            <ul className="mt-3 space-y-2.5">
              {summary.what_we_know.map((w, i) => <li key={i} className="flex gap-2.5 leading-relaxed"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />{w}</li>)}
            </ul>
          </section>
          {summary.unclear.length > 0 && (
            <section className="glass rounded-3xl p-6">
              <h3 className="font-mono text-[10px] font-semibold uppercase tracking-[.2em] text-amber-300">Still unclear</h3>
              <ul className="mt-3 space-y-2.5 text-[15px]">
                {summary.unclear.map((w, i) => <li key={i} className="flex gap-2.5 leading-relaxed"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" />{w}</li>)}
              </ul>
            </section>
          )}
          {summary.why_it_matters && (
            <section className={`relative overflow-hidden rounded-3xl border border-line p-6 ${summary.unclear.length ? "" : "sm:col-span-2"}`}>
              <span className="pointer-events-none absolute inset-0 opacity-25" style={{ background: "linear-gradient(120deg, var(--c-a), var(--c-b))" }} />
              <h3 className="relative font-mono text-[10px] font-semibold uppercase tracking-[.2em] text-cink">Why it matters</h3>
              <p className="relative mt-3 text-[17px] leading-relaxed">{summary.why_it_matters}</p>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
