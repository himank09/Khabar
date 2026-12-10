"use client";
import { useEffect, useRef, useState } from "react";
import { useLang, useT } from "./I18n";

type State = "idle" | "playing" | "paused";
const RATES = [0.8, 1, 1.25, 1.5];

function pickVoice(code: string) {
  const vs = speechSynthesis.getVoices();
  const base = code.split("-")[0];
  return vs.find((v) => v.lang === code) ?? vs.find((v) => v.lang.startsWith(base)) ?? null;
}

/**
 * Read text aloud with the browser's own speech engine (free, offline-capable), in the reader's language.
 * `parts` are spoken one after another, so a briefing can be paused between stories.
 */
export function Listen({ parts, label, className = "", story = false }: { parts: string[]; label?: string; className?: string; story?: boolean }) {
  const t = useT();
  const lang = useLang();
  const [state, setState] = useState<State>("idle");
  const [rate, setRate] = useState(1);
  const [pos, setPos] = useState(0);
  const [supported, setSupported] = useState(false);
  const idx = useRef(0);
  const run = useRef(0); // bumps on every (re)start so callbacks from cancelled utterances are ignored
  const live = useRef(true);

  useEffect(() => {
    setSupported(typeof window !== "undefined" && "speechSynthesis" in window);
    live.current = true;
    const stopAll = () => { run.current++; setState("idle"); };
    window.addEventListener("kh-stop-listen", stopAll);
    return () => { live.current = false; window.removeEventListener("kh-stop-listen", stopAll); if ("speechSynthesis" in window) speechSynthesis.cancel(); };
  }, []);

  function speakFrom(i: number, r = rate) {
    speechSynthesis.cancel();
    const my = ++run.current;
    idx.current = i;
    setPos(i);
    if (i >= parts.length) { setState("idle"); return; }
    const u = new SpeechSynthesisUtterance(parts[i]);
    u.lang = lang.speech;
    const v = pickVoice(lang.speech);
    if (v) u.voice = v;
    u.rate = r;
    u.onend = () => { if (live.current && run.current === my) speakFrom(i + 1, r); };
    u.onerror = () => { if (live.current && run.current === my) setState("idle"); };
    speechSynthesis.speak(u);
    setState("playing");
  }

  if (!supported || !parts.length) return null;

  return (
    <div className={`inline-flex items-center gap-1 rounded-full bg-[var(--s2)] p-1 ${className}`} role="group" aria-label={label ?? t("listen")}>
      {state === "idle" ? (
        <button type="button" onClick={() => speakFrom(0)} data-listen-story={story ? "" : undefined} className="state morph inline-flex h-9 items-center gap-1.5 px-3.5 text-sm">
          <svg viewBox="0 0 20 20" className="h-4 w-4 fill-accent" aria-hidden><path d="M4 7h3l4-3.5v13L7 13H4z" /><path d="M13.5 6.5a5 5 0 010 7M15.8 4.2a8.2 8.2 0 010 11.6" stroke="currentColor" strokeWidth="1.5" fill="none" className="text-accent" /></svg>
          {label ?? t("listen")}
        </button>
      ) : (
        <>
          <button type="button" onClick={() => { if (state === "playing") { speechSynthesis.pause(); setState("paused"); } else { speechSynthesis.resume(); setState("playing"); } }}
            className="inline-flex h-8 items-center gap-1.5 rounded-full bg-accent px-3 text-sm font-semibold text-[var(--on-accent)]">
            {state === "playing" ? <>❚❚ {t("pause")}</> : <>▶ {t("resume")}</>}
          </button>
          <button type="button" onClick={() => { run.current++; speechSynthesis.cancel(); setState("idle"); }} className="h-8 rounded-full px-3 text-sm text-muted hover:text-fg">■ {t("stop")}</button>
          {parts.length > 1 && <span className="px-1 font-mono text-[11px] text-muted" aria-live="polite">{Math.min(pos + 1, parts.length)}/{parts.length}</span>}
        </>
      )}
      <button type="button" aria-label={`${t("speed")} ${rate}×`}
        onClick={() => { const r = RATES[(RATES.indexOf(rate) + 1) % RATES.length]; setRate(r); if (state === "playing") speakFrom(idx.current, r); }}
        className="h-8 rounded-full px-2.5 font-mono text-xs text-muted hover:text-fg">{rate}×</button>
    </div>
  );
}
