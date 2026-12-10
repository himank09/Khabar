"use client";
import { useEffect, useRef, useState } from "react";
import { LANGS } from "@/lib/i18n";
import { setLanguage, useLang, useT } from "./I18n";

export type A11y = { fs: number; contrast: boolean; dyslexia: boolean; motion: boolean; spacing: boolean; simple: boolean };
const DEFAULTS: A11y = { fs: 1, contrast: false, dyslexia: false, motion: false, spacing: false, simple: false };
const KEY = "kh_a11y";

/** Runs in <head> before paint: applies saved settings so the page never flashes the defaults. */
export const A11Y_BOOT = `try{var a=JSON.parse(localStorage.getItem("${KEY}")||"{}"),h=document.documentElement;if(a.fs)h.style.setProperty("--fs",a.fs);["contrast","dyslexia","motion","spacing","simple"].forEach(function(k){if(a[k])h.classList.add("a11y-"+k)})}catch(e){}`;

export function readA11y(): A11y {
  try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || "{}") }; } catch { return DEFAULTS; }
}

function apply(a: A11y) {
  const h = document.documentElement;
  h.style.setProperty("--fs", String(a.fs));
  (["contrast", "dyslexia", "motion", "spacing", "simple"] as const).forEach((k) => h.classList.toggle(`a11y-${k}`, a[k]));
  try { localStorage.setItem(KEY, JSON.stringify(a)); } catch {}
  window.dispatchEvent(new CustomEvent("kh-a11y", { detail: a }));
}

/** Simple-language mode is read by story pages to open in the "explain like I'm 12" version. */
export function useSimpleLanguage() {
  const [simple, setSimple] = useState(false);
  useEffect(() => {
    setSimple(readA11y().simple);
    const on = (e: Event) => setSimple((e as CustomEvent<A11y>).detail.simple);
    window.addEventListener("kh-a11y", on);
    return () => window.removeEventListener("kh-a11y", on);
  }, []);
  return simple;
}

function Toggle({ label, on, set }: { label: string; on: boolean; set: (v: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => set(!on)}
      className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left text-sm hover:bg-white/5">
      <span>{label}</span>
      <span aria-hidden className={`relative h-6 w-10 shrink-0 rounded-full transition ${on ? "bg-accent" : "bg-white/15"}`}>
        <span className={`absolute top-1 h-4 w-4 rounded-full bg-[#0c0b0a] transition-all ${on ? "left-5" : "left-1"}`} />
      </span>
    </button>
  );
}

/** Floating accessibility + language panel, bottom corner of every page. All choices persist. */
export function A11yPanel() {
  const t = useT();
  const lang = useLang();
  const [open, setOpen] = useState(false);
  const [a, setA] = useState<A11y>(DEFAULTS);
  const btn = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => { setA(readA11y()); }, []);
  useEffect(() => {
    if (!open) return;
    panel.current?.querySelector<HTMLElement>("select, button")?.focus();
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); btn.current?.focus(); } };
    addEventListener("keydown", esc);
    return () => removeEventListener("keydown", esc);
  }, [open]);

  const set = (patch: Partial<A11y>) => setA((prev) => { const next = { ...prev, ...patch }; apply(next); return next; });
  const sizes = [0.9, 1, 1.125, 1.25, 1.4, 1.6];
  const idx = sizes.findIndex((s) => Math.abs(s - a.fs) < 0.01);

  return (
    <div className="fixed bottom-4 end-4 z-50 print:hidden">
      {open && (
        <div ref={panel} id="a11y-panel" role="dialog" aria-modal="false" aria-labelledby="a11y-h"
          className="mb-3 w-[min(92vw,330px)] rounded-3xl border border-line bg-[#171512] p-3 shadow-2xl">
          <div className="flex items-center justify-between px-3 pb-2 pt-1">
            <h2 id="a11y-h" className="display text-xl">{t("accessibility")}</h2>
            <button type="button" onClick={() => set(DEFAULTS)} className="text-xs text-muted underline-offset-2 hover:text-fg hover:underline">{t("reset")}</button>
          </div>

          <label htmlFor="lang-select" className="block px-3 pt-1 text-[11px] uppercase tracking-wider text-muted">{t("language")}</label>
          <div className="px-3 pb-2 pt-1">
            <select id="lang-select" value={lang.code} onChange={(e) => setLanguage(e.target.value)}
              className="h-10 w-full rounded-xl border border-line bg-white/5 px-3 text-sm outline-none focus:border-accent/60">
              {LANGS.map((l) => <option key={l.code} value={l.code} lang={l.code} className="bg-[#171512]">{l.native}{l.native !== l.name ? ` · ${l.name}` : ""}</option>)}
            </select>
          </div>

          <div className="flex items-center justify-between gap-2 px-3 py-2">
            <span className="text-sm">{t("textSize")}</span>
            <div className="flex items-center gap-1.5" role="group" aria-label={t("textSize")}>
              <button type="button" aria-label="A-" disabled={idx <= 0} onClick={() => set({ fs: sizes[Math.max(0, idx - 1)] })}
                className="h-9 w-10 rounded-xl border border-line text-sm disabled:opacity-40">A−</button>
              <span className="w-12 text-center font-mono text-xs tabular-nums" aria-live="polite">{Math.round(a.fs * 100)}%</span>
              <button type="button" aria-label="A+" disabled={idx >= sizes.length - 1} onClick={() => set({ fs: sizes[Math.min(sizes.length - 1, idx + 1)] })}
                className="h-9 w-10 rounded-xl border border-line text-base font-semibold disabled:opacity-40">A+</button>
            </div>
          </div>
          <Toggle label={t("highContrast")} on={a.contrast} set={(v) => set({ contrast: v })} />
          <Toggle label={t("dyslexiaFont")} on={a.dyslexia} set={(v) => set({ dyslexia: v })} />
          <Toggle label={t("lineSpacing")} on={a.spacing} set={(v) => set({ spacing: v })} />
          <Toggle label={t("reduceMotion")} on={a.motion} set={(v) => set({ motion: v })} />
          <Toggle label={t("simpleLanguage")} on={a.simple} set={(v) => set({ simple: v })} />
        </div>
      )}
      <button ref={btn} type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-controls="a11y-panel"
        aria-label={`${t("accessibility")} · ${t("language")}`}
        className="ms-auto flex h-13 w-13 items-center justify-center rounded-full bg-accent text-[#0c0b0a] shadow-[0_10px_30px_-8px_rgba(0,0,0,.8)] transition hover:scale-105">
        <svg viewBox="0 0 24 24" className="h-7 w-7" aria-hidden fill="currentColor">
          <circle cx="12" cy="4.2" r="2.2" />
          <path d="M4 8.2c2.6.8 5.3 1.2 8 1.2s5.4-.4 8-1.2l.5 1.9c-2 .6-4.1 1-6.2 1.2v3.4l2.2 7.1-1.9.6L12.5 16h-1l-2.1 6.4-1.9-.6 2.2-7.1v-3.4c-2.1-.2-4.2-.6-6.2-1.2z" />
        </svg>
      </button>
    </div>
  );
}
