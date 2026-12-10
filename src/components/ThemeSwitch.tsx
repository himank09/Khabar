"use client";
import { useEffect, useState } from "react";
import { useT } from "./I18n";

export type Mode = "light" | "dark" | "system";
const KEY = "kh_mode";

function systemDark() { return matchMedia("(prefers-color-scheme: dark)").matches; }

/** Applies a mode to <html>, with a circular reveal from the point that was clicked (skipped for reduced motion). */
export function applyMode(mode: Mode, from?: { x: number; y: number }) {
  const h = document.documentElement;
  const dark = mode === "dark" || (mode === "system" && systemDark());
  try { localStorage.setItem(KEY, mode); } catch {}
  document.cookie = `${KEY}=${mode}; path=/; max-age=31536000; samesite=lax`;
  window.dispatchEvent(new CustomEvent("kh-mode", { detail: mode }));
  if (h.classList.contains("dark") === dark) return;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches || h.classList.contains("a11y-motion");
  const doc = document as Document & { startViewTransition?: (cb: () => void) => { finished: Promise<void> } };
  if (!doc.startViewTransition || still) { h.classList.toggle("dark", dark); return; }
  if (from) { h.style.setProperty("--tx", `${from.x}px`); h.style.setProperty("--ty", `${from.y}px`); }
  h.classList.add("theme-switching");
  doc.startViewTransition(() => { h.classList.toggle("dark", dark); }).finished.finally(() => h.classList.remove("theme-switching"));
}

export function readMode(): Mode {
  try { const m = localStorage.getItem(KEY); if (m === "light" || m === "dark" || m === "system") return m; } catch {}
  return "system";
}

const ICON: Record<Mode, React.ReactNode> = {
  light: <><circle cx="12" cy="12" r="4.2" /><path d="M12 2.5v2.2M12 19.3v2.2M4.6 4.6l1.6 1.6M17.8 17.8l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.6 19.4l1.6-1.6M17.8 6.2l1.6-1.6" /></>,
  dark: <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z" />,
  system: <><rect x="3" y="4.5" width="18" height="12" rx="2" /><path d="M8 20h8M12 16.5V20" /></>,
};

/** Light / Dark / System. A segmented control on wide screens, one cycling button on phones. */
export function ThemeSwitch({ compact = false, className = "" }: { compact?: boolean; className?: string }) {
  const t = useT();
  const [mode, setMode] = useState<Mode>("system");
  useEffect(() => {
    setMode(readMode());
    const onMode = (e: Event) => setMode((e as CustomEvent<Mode>).detail);
    const mq = matchMedia("(prefers-color-scheme: dark)");
    const onSys = () => { if (readMode() === "system") applyMode("system"); };
    window.addEventListener("kh-mode", onMode);
    mq.addEventListener("change", onSys);
    return () => { window.removeEventListener("kh-mode", onMode); mq.removeEventListener("change", onSys); };
  }, []);
  const label: Record<Mode, string> = { light: t("themeLight"), dark: t("themeDark"), system: t("themeSystem") };
  const pick = (m: Mode, e: React.MouseEvent) => { setMode(m); applyMode(m, { x: e.clientX, y: e.clientY }); };
  const svg = (m: Mode) => <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{ICON[m]}</svg>;

  if (compact) {
    const next: Mode = mode === "system" ? "light" : mode === "light" ? "dark" : "system";
    return (
      <button type="button" onClick={(e) => pick(next, e)} className={`state morph h-10 w-10 place-items-center rounded-full bg-[var(--s2)] text-fg ${className}`}
        aria-label={`${t("theme")}: ${label[mode]}. ${t("themeNext")}: ${label[next]}`} title={`${t("theme")}: ${label[mode]}`}>
        {svg(mode)}
      </button>
    );
  }
  return (
    <div role="radiogroup" aria-label={t("theme")} className={`items-center gap-0.5 rounded-full bg-[var(--s2)] p-1 ${className}`}>
      {(["light", "dark", "system"] as Mode[]).map((m) => (
        <button key={m} type="button" role="radio" aria-checked={mode === m} aria-label={label[m]} title={label[m]} onClick={(e) => pick(m, e)}
          className={`state grid h-8 w-8 place-items-center rounded-full transition-[background-color,color] duration-300 ${mode === m ? "bg-[var(--card-solid)] text-accent shadow-sm" : "text-muted hover:text-fg"}`}>
          {svg(m)}
        </button>
      ))}
    </div>
  );
}
