"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import type { OtdItem } from "@/lib/today";
import { useT } from "./I18n";

type Kind = "events" | "births" | "holidays";

function Pic({ item, className = "" }: { item: OtdItem; className?: string }) {
  const [bad, setBad] = useState(false);
  const alt = item.title ? `${item.title}` : item.text.slice(0, 80);
  if (!item.image || bad) {
    return (
      <div className={`grid place-items-center bg-[#171512] ${className}`} role="img" aria-label={alt}>
        <span className="display text-5xl italic text-accent/80">{item.year ?? "✦"}</span>
      </div>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={item.image} alt={alt} loading="lazy" decoding="async" referrerPolicy="no-referrer"
      onError={() => setBad(true)} onLoad={(e) => e.currentTarget.naturalWidth < 60 && setBad(true)}
      className={`object-cover ${className}`} />
  );
}

/** "What's special today": events, births and observances for this date, with pictures, from Wikipedia. */
export function TodaySpecial({ line, weekday, dateLabel, events, births, holidays }: {
  line: string | null; weekday: string; dateLabel: string; events: OtdItem[]; births: OtdItem[]; holidays: OtdItem[];
}) {
  const t = useT();
  const tabs = ([["events", events], ["births", births], ["holidays", holidays]] as [Kind, OtdItem[]][]).filter(([, l]) => l.length);
  const [kind, setKind] = useState<Kind>(tabs[0]?.[0] ?? "events");
  const [seed, setSeed] = useState(0);
  const [open, setOpen] = useState<OtdItem | null>(null);
  const dlg = useRef<HTMLDialogElement>(null);
  const list = tabs.find(([k]) => k === kind)?.[1] ?? [];

  const shown = useMemo(() => {
    if (!seed) return list.slice(0, 6);
    const a = [...list];
    let s = seed;
    for (let i = a.length - 1; i > 0; i--) { s = (s * 9301 + 49297) % 233280; const j = Math.floor((s / 233280) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a.slice(0, 6);
  }, [list, seed]);

  useEffect(() => {
    const d = dlg.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  const label: Record<Kind, string> = { events: t("events"), births: t("births"), holidays: t("observances") };

  return (
    <section aria-labelledby="today-h" className="glass relative overflow-hidden rounded-3xl p-5 md:p-8">
      <p className="font-mono text-[11px] uppercase tracking-[.25em] text-muted">{weekday} · {dateLabel}</p>
      <h1 id="today-h" className="display mt-3 text-4xl leading-[1.05] md:text-6xl">{t("today")} <em className="kw">{t("inOneLine")}</em></h1>
      <p className="mt-4 max-w-3xl text-lg leading-relaxed text-fg/85 md:text-xl">{line || t("todayFallback")}</p>

      {tabs.length > 0 && (
        <>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <h2 className="display mr-auto text-2xl md:text-3xl">{t("special").split(" ").slice(0, -1).join(" ")} <em className="kw">{t("special").split(" ").slice(-1)}</em></h2>
            <div role="tablist" aria-label={t("onThisDay")} className="flex rounded-full border border-line p-1">
              {tabs.map(([k]) => (
                <button key={k} role="tab" type="button" aria-selected={kind === k} id={`otd-tab-${k}`} aria-controls="otd-panel"
                  onClick={() => { setKind(k); setSeed(0); }}
                  className={`rounded-full px-3.5 py-1.5 text-sm transition ${kind === k ? "bg-accent text-[#0c0b0a] font-semibold" : "text-muted hover:text-fg"}`}>
                  {label[k]}
                </button>
              ))}
            </div>
            <button type="button" onClick={() => setSeed(Math.floor(Math.random() * 1e6) + 1)}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line px-3.5 text-sm text-fg/85 transition hover:border-accent/60">
              <span aria-hidden>⤨</span>{t("surprise")}
            </button>
          </div>

          <div id="otd-panel" role="tabpanel" aria-labelledby={`otd-tab-${kind}`}>
          <ul aria-live="polite" className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {shown.map((it) => (
              <li key={`${kind}${it.text}`} className="wx-swap">
                <button type="button" onClick={() => setOpen(it)}
                  className="group flex h-full w-full gap-3 rounded-2xl border border-line bg-white/[.03] p-2.5 text-left transition hover:border-accent/50 hover:bg-white/[.06]">
                  <Pic item={it} className="h-24 w-24 shrink-0 rounded-xl" />
                  <span className="flex min-w-0 flex-col">
                    {it.year != null && <span className="w-fit rounded-full border border-accent/40 px-2 py-0.5 font-mono text-[11px] text-accent">{it.year}</span>}
                    <span className="mt-1.5 line-clamp-3 text-sm leading-snug text-fg/90 group-hover:text-fg">{it.text}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          </div>
        </>
      )}

      <dialog ref={dlg} onClose={() => setOpen(null)} onClick={(e) => e.target === dlg.current && setOpen(null)}
        aria-labelledby="otd-dlg-h" className="m-auto w-[min(92vw,560px)] overflow-hidden rounded-3xl border border-line bg-[#14120f] p-0 text-fg backdrop:bg-black/70">
        {open && (
          <div>
            <Pic item={open} className="h-56 w-full" />
            <div className="p-5">
              {open.year != null && <span className="rounded-full border border-accent/40 px-2 py-0.5 font-mono text-xs text-accent">{open.year}</span>}
              <h3 id="otd-dlg-h" className="display mt-2 text-2xl leading-tight">{open.title ?? open.text}</h3>
              <p className="mt-2 text-sm leading-relaxed text-fg/85">{open.text}</p>
              {open.extract && open.extract !== open.text && <p className="mt-3 text-sm leading-relaxed text-muted">{open.extract}</p>}
              <div className="mt-5 flex items-center justify-between gap-3">
                {open.url ? <a href={open.url} target="_blank" rel="noopener noreferrer" className="text-sm font-semibold text-accent hover:underline">{t("readOnWiki")} ↗</a> : <span />}
                <button type="button" autoFocus onClick={() => setOpen(null)} className="rounded-full border border-line px-4 py-1.5 text-sm hover:border-accent/60">{t("close")}</button>
              </div>
            </div>
          </div>
        )}
      </dialog>
    </section>
  );
}
