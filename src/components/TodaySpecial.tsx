"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import type { OtdItem } from "@/lib/today";
import { useLang, useT } from "./I18n";

type Kind = "events" | "births" | "holidays";

function Pic({ item, className = "" }: { item: OtdItem; className?: string }) {
  const [bad, setBad] = useState(false);
  const [contain, setContain] = useState(false);
  const ref = useRef<HTMLImageElement>(null);
  useEffect(() => { const i = ref.current; if (i?.complete && !i.naturalWidth) setBad(true); }, []);
  const alt = item.title ? `${item.title}` : item.text.slice(0, 80);
  if (!item.image || bad) {
    return (
      <div className={`grid place-items-center bg-[var(--s2)] ${className}`} role="img" aria-label={alt}>
        <span className="display text-5xl italic text-accent/80">{item.year ?? "✦"}</span>
      </div>
    );
  }
  return (
    <div className={`relative overflow-hidden bg-[var(--s2)] ${className}`}>
      {contain && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={item.image} alt="" aria-hidden referrerPolicy="no-referrer" className="absolute inset-0 h-full w-full scale-110 object-cover opacity-70 blur-2xl brightness-50" />
      )}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img ref={ref} src={item.image} alt={alt} loading="lazy" decoding="async" referrerPolicy="no-referrer"
        onError={() => setBad(true)}
        onLoad={(e) => {
          const i = e.currentTarget, f = i.parentElement!;
          if (i.naturalWidth < 60) return setBad(true);
          const r = i.naturalWidth / i.naturalHeight / (f.clientWidth / Math.max(1, f.clientHeight));
          if (r < 0.7 || r > 1.8) setContain(true);
        }}
        className={`absolute inset-0 h-full w-full ${contain ? "object-contain" : "object-cover object-[50%_25%]"}`} />
    </div>
  );
}

/** The day in one sentence, big, at the top of the home page. */
export function TodayLine({ line, weekday, dateLabel }: { line: string | null; weekday: string; dateLabel: string }) {
  const t = useT();
  const lang = useLang();
  let date = `${weekday} · ${dateLabel}`;
  try { date = new Date().toLocaleDateString(lang.code, { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" }); } catch {}
  return (
    <div className="rise">
      <p className="font-mono text-[11px] uppercase tracking-[.25em] text-muted" suppressHydrationWarning>{date}</p>
      <h1 id="today-h" className="display mt-2 text-[clamp(34px,5vw,64px)] leading-[1.02]">{t("today")} <em className="kw">{t("inOneLine")}</em></h1>
      <p className="mt-3 max-w-4xl text-lg leading-relaxed text-fg/85 md:text-[22px] md:leading-[1.5]">{line || t("todayFallback")}</p>
    </div>
  );
}

/** "What's special today": events, births and observances for this date, with pictures, from Wikipedia. */
export function TodaySpecial({ events, births, holidays }: { events: OtdItem[]; births: OtdItem[]; holidays: OtdItem[] }) {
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
    <section aria-labelledby="special-h" className="flex flex-col rounded-[28px] bg-[var(--s1)] p-5 md:p-6">
      <div className="flex flex-wrap items-center gap-2">
        <h2 id="special-h" className="display mr-auto text-[28px] leading-none">{t("special").split(" ").slice(0, -1).join(" ")} <em className="kw">{t("special").split(" ").slice(-1)}</em></h2>
        <button type="button" onClick={() => setSeed(Math.floor(Math.random() * 1e6) + 1)}
          className="morph state inline-flex h-10 items-center gap-1.5 bg-[var(--s3)] px-4 text-sm text-fg/90">
          <span aria-hidden>⤨</span>{t("surprise")}
        </button>
      </div>
      {tabs.length > 0 ? (
        <>
          {/* M3 segmented button */}
          <div role="tablist" aria-label={t("onThisDay")} className="mt-4 grid grid-flow-col overflow-hidden rounded-full border border-line">
            {tabs.map(([k], i) => (
              <button key={k} role="tab" type="button" aria-selected={kind === k} id={`otd-tab-${k}`} aria-controls="otd-panel"
                onClick={() => { setKind(k); setSeed(0); }}
                className={`state flex h-10 items-center justify-center gap-1.5 px-3 text-sm transition-colors ${i ? "border-l border-line" : ""} ${kind === k ? "bg-accent/20 font-semibold text-fg" : "text-muted"}`}>
                {kind === k && <span aria-hidden className="text-accent">✓</span>}{label[k]}
              </button>
            ))}
          </div>
          <div id="otd-panel" role="tabpanel" aria-labelledby={`otd-tab-${kind}`} className="mt-4 flex-1">
            <ul aria-live="polite" className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
              {shown.map((it, n) => (
                <li key={`${kind}${seed}${it.text}`} className="wx-swap" style={{ animationDelay: `${n * 40}ms` }}>
                  <button type="button" onClick={() => setOpen(it)}
                    className="group state flex h-full w-full flex-col overflow-hidden rounded-[20px] bg-[var(--s2)] text-left transition-transform duration-300 hover:-translate-y-1">
                    <Pic item={it} className="aspect-[3/2] w-full" />
                    <span className="flex min-w-0 flex-col p-3">
                      {it.year != null && <span className="w-fit rounded-full bg-accent px-2 py-0.5 font-mono text-[11px] text-[var(--on-accent)]">{it.year}</span>}
                      <span className="mt-1.5 line-clamp-3 text-[13.5px] leading-snug text-fg/90">{it.text}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </>
      ) : <p className="mt-4 text-sm text-muted">{t("loading")}</p>}

      <dialog ref={dlg} onClose={() => setOpen(null)} onClick={(e) => e.target === dlg.current && setOpen(null)}
        aria-labelledby="otd-dlg-h" data-lenis-prevent className="m-auto max-h-[88vh] w-[min(92vw,560px)] overflow-y-auto rounded-[28px] bg-[var(--s2)] p-0 text-fg backdrop:bg-black/70">
        {open && (
          <div>
            <Pic item={open} className="aspect-[16/9] w-full" />
            <div className="p-5">
              {open.year != null && <span className="rounded-full border border-accent/40 px-2 py-0.5 font-mono text-xs text-accent">{open.year}</span>}
              <h3 id="otd-dlg-h" className="display mt-2 text-2xl leading-tight">{open.title ?? open.text}</h3>
              <p className="mt-2 text-sm leading-relaxed text-fg/85">{open.text}</p>
              {open.extract && open.extract !== open.text && <p className="mt-3 text-sm leading-relaxed text-muted">{open.extract}</p>}
              <div className="mt-5 flex items-center justify-between gap-3">
                {open.url ? <a href={open.url} target="_blank" rel="noopener noreferrer" className="text-sm font-semibold text-accent hover:underline">{t("readOnWiki")} ↗</a> : <span />}
                <button type="button" autoFocus onClick={() => setOpen(null)} className="morph state bg-accent px-5 py-2 text-sm font-semibold text-[var(--on-accent)]">{t("close")}</button>
              </div>
            </div>
          </div>
        )}
      </dialog>
    </section>
  );
}
