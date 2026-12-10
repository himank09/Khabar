"use client";
import { useEffect, useRef, useState } from "react";
import { useLang, useT } from "./I18n";
import { LanguagePicker } from "./LanguagePicker";
import { ThemeSwitch } from "./ThemeSwitch";

export type A11y = { fs: number; contrast: boolean; dyslexia: boolean; motion: boolean; spacing: boolean; simple: boolean; voice: boolean };
const DEFAULTS: A11y = { fs: 1, contrast: false, dyslexia: false, motion: false, spacing: false, simple: false, voice: false };
const KEY = "kh_a11y";

/** Runs in <head> before paint: applies saved settings so the page never flashes the defaults. */
export const A11Y_BOOT = `try{var a=JSON.parse(localStorage.getItem("${KEY}")||"{}"),h=document.documentElement;if(a.fs)h.style.setProperty("--fs",a.fs);["contrast","dyslexia","motion","spacing","simple","voice"].forEach(function(k){if(a[k])h.classList.add("a11y-"+k)});var m=localStorage.getItem("kh_mode")||"system";if(m==="dark"||(m==="system"&&matchMedia("(prefers-color-scheme: dark)").matches))h.classList.add("dark")}catch(e){}`;

export function readA11y(): A11y {
  try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || "{}") }; } catch { return DEFAULTS; }
}

export function apply(a: A11y) {
  const h = document.documentElement;
  h.style.setProperty("--fs", String(a.fs));
  (["contrast", "dyslexia", "motion", "spacing", "simple", "voice"] as const).forEach((k) => h.classList.toggle(`a11y-${k}`, a[k]));
  try { localStorage.setItem(KEY, JSON.stringify(a)); } catch {}
  window.dispatchEvent(new CustomEvent("kh-a11y", { detail: a }));
}

/** Change some settings from anywhere (e.g. the Alt+V shortcut). */
export function setA11y(patch: Partial<A11y>) { apply({ ...readA11y(), ...patch }); }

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
      className="state flex w-full items-center justify-between gap-3 rounded-2xl px-3 py-2.5 text-left text-sm">
      <span>{label}</span>
      <span aria-hidden className={`relative h-6 w-10 shrink-0 rounded-full transition ${on ? "bg-accent" : "bg-white/15"}`}>
        <span className={`absolute top-1 h-4 w-4 rounded-full bg-[var(--bg)] transition-all ${on ? "left-5" : "left-1"}`} />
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

  // Re-apply after a language switch: the server re-renders <html> and its class list.
  useEffect(() => { const v = readA11y(); setA(v); apply(v); }, [lang.code]);
  useEffect(() => {
    const on = (e: Event) => setA((e as CustomEvent<A11y>).detail);
    window.addEventListener("kh-a11y", on);
    return () => window.removeEventListener("kh-a11y", on);
  }, []);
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
          data-lenis-prevent className="rise mb-3 max-h-[75vh] w-[min(92vw,340px)] overflow-y-auto rounded-[28px] bg-[var(--s3)] p-3 shadow-[0_24px_60px_-20px_rgba(0,0,0,.9)]">
          <div className="flex items-center justify-between px-3 pb-2 pt-1">
            <h2 id="a11y-h" className="display text-xl">{t("accessibility")}</h2>
            <button type="button" onClick={() => set(DEFAULTS)} className="text-xs text-muted underline-offset-2 hover:text-fg hover:underline">{t("reset")}</button>
          </div>

          <div className="flex items-center justify-between gap-2 px-3 pb-2">
            <span className="text-sm">{t("language")}</span>
            <LanguagePicker />
          </div>

          <div className="flex items-center justify-between gap-2 px-3 pb-2">
            <span className="text-sm">{t("theme")}<span className="block text-xs text-muted">{t("themeHint")}</span></span>
            <ThemeSwitch className="flex shrink-0" />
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
          <Toggle label={`${t("voiceMode")} (Alt+V)`} on={a.voice} set={(v) => set({ voice: v })} />
          <p className="px-3 pb-1 text-xs leading-relaxed text-muted">{t("voiceModeHint")}</p>
          <Toggle label={t("highContrast")} on={a.contrast} set={(v) => set({ contrast: v })} />
          <Toggle label={t("dyslexiaFont")} on={a.dyslexia} set={(v) => set({ dyslexia: v })} />
          <Toggle label={t("lineSpacing")} on={a.spacing} set={(v) => set({ spacing: v })} />
          <Toggle label={t("reduceMotion")} on={a.motion} set={(v) => set({ motion: v })} />
          <Toggle label={t("simpleLanguage")} on={a.simple} set={(v) => set({ simple: v })} />
        </div>
      )}
      <button ref={btn} type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-controls="a11y-panel"
        aria-label={`${t("accessibility")} · ${t("language")}`}
        className="morph state ms-auto flex h-14 w-14 items-center justify-center bg-accent text-[var(--on-accent)] shadow-[0_10px_30px_-8px_rgba(0,0,0,.8)] [--r:18px]">
        <svg viewBox="0 0 24 24" className="h-7 w-7" aria-hidden fill="currentColor">
          <circle cx="12" cy="4.2" r="2.2" />
          <path d="M4 8.2c2.6.8 5.3 1.2 8 1.2s5.4-.4 8-1.2l.5 1.9c-2 .6-4.1 1-6.2 1.2v3.4l2.2 7.1-1.9.6L12.5 16h-1l-2.1 6.4-1.9-.6 2.2-7.1v-3.4c-2.1-.2-4.2-.6-6.2-1.2z" />
        </svg>
      </button>
    </div>
  );
}
