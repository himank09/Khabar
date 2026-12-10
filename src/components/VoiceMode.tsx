"use client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { LANGS } from "@/lib/i18n";
import { TABS } from "@/lib/tabs";
import { readA11y, setA11y } from "./A11yPanel";
import { saveLanguage, useLang, useT } from "./I18n";

/*
 * Voice mode: a built-in talkback for blind and low-vision readers who don't run a screen reader.
 * - Speaks whatever gets focus (cards announce position, trust and headline).
 * - Keys: J/K or ↓/↑ move between stories, Enter opens, R reads, S stops, B goes back, M listens for a command.
 * - Voice commands (where the browser supports speech recognition): next, previous, open, read this, go back,
 *   top stories, any section name, weather, weather in <city>, change language to <language>, stop, ask <question>.
 * - A caption box shows what was heard and what is being spoken.
 * When it's off it does nothing, so real screen readers (TalkBack, VoiceOver, NVDA) work on the page's own semantics.
 */

type SR = { lang: string; interimResults: boolean; continuous: boolean; start(): void; stop(): void; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onend: (() => void) | null; onerror: (() => void) | null };

function describe(el: Element, t: (k: string) => string): string {
  const story = el.closest("[data-story]");
  if (story) {
    const all = [...document.querySelectorAll("[data-story]")];
    const n = all.indexOf(story) + 1;
    return `${t("storyNofM").replace("{n}", String(n)).replace("{m}", String(all.length))}. ${(story.getAttribute("data-speak") ?? "").replace(/[.\s]*$/, "")}. ${t("pressEnter")}`;
  }
  const own = el.getAttribute("data-speak") || el.getAttribute("aria-label") || (el as HTMLElement).innerText || el.getAttribute("title") || "";
  const role = el.getAttribute("role") || el.tagName.toLowerCase();
  const kind = role === "a" || role === "link" ? "link" : role === "button" || role === "switch" ? "button" : /^h[1-6]$/.test(role) ? "heading" : role === "input" || role === "combobox" ? "edit" : "";
  const state = el.getAttribute("aria-checked") === "true" || el.getAttribute("aria-pressed") === "true" ? ", on" : el.getAttribute("aria-checked") === "false" ? ", off" : "";
  return `${own.replace(/\s+/g, " ").trim().slice(0, 240)}${kind ? `, ${kind}` : ""}${state}`;
}

export function VoiceMode() {
  const t = useT();
  const lang = useLang();
  const router = useRouter();
  const [on, setOn] = useState(false);
  const [heard, setHeard] = useState("");
  const [said, setSaid] = useState("");
  const [listening, setListening] = useState(false);
  const [canListen, setCanListen] = useState(false);
  const rec = useRef<SR | null>(null);

  const say = useCallback((text: string) => {
    if (!text || typeof speechSynthesis === "undefined") return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const voices = speechSynthesis.getVoices();
    const v = voices.find((x) => x.lang === lang.speech) || voices.find((x) => x.lang.startsWith(lang.code)) || voices.find((x) => x.lang.startsWith("en"));
    if (v) { u.voice = v; u.lang = v.lang; } else u.lang = lang.speech;
    u.rate = 1.02;
    speechSynthesis.speak(u);
    setSaid(text);
  }, [lang]);

  useEffect(() => {
    setOn(readA11y().voice);
    setCanListen(typeof window !== "undefined" && ("SpeechRecognition" in window || "webkitSpeechRecognition" in window));
    const sync = (e: Event) => setOn((e as CustomEvent<{ voice: boolean }>).detail.voice);
    window.addEventListener("kh-a11y", sync);
    return () => window.removeEventListener("kh-a11y", sync);
  }, []);

  // Others (weather card, Ask) can ask Voice mode to say something.
  useEffect(() => {
    if (!on) return;
    const h = (e: Event) => say((e as CustomEvent<string>).detail);
    window.addEventListener("kh-say", h);
    return () => window.removeEventListener("kh-say", h);
  }, [on, say]);

  const move = useCallback((dir: 1 | -1) => {
    const cards = [...document.querySelectorAll<HTMLElement>("[data-story]")].filter((c) => c.offsetParent !== null);
    if (!cards.length) return;
    const cur = cards.findIndex((c) => c.contains(document.activeElement));
    const next = cards[Math.max(0, Math.min(cards.length - 1, cur < 0 ? 0 : cur + dir))];
    (next.querySelector<HTMLElement>("a[href]") ?? next).focus();
    next.scrollIntoView({ block: "center", behavior: "smooth" });
  }, []);

  const readCurrent = useCallback(() => {
    const listen = document.querySelector<HTMLButtonElement>("[data-listen-story]");
    if (listen && !document.activeElement?.closest("[data-story]")) { listen.click(); setSaid(t("speaking")); return; }
    const el = document.activeElement?.closest("[data-story]") ?? document.activeElement;
    if (el) say(describe(el, t));
  }, [say, t]);

  const stop = useCallback(() => { speechSynthesis?.cancel(); window.dispatchEvent(new Event("kh-stop-listen")); setSaid(""); }, []);

  const ask = useCallback(async (q: string) => {
    say(t("searchingNews"));
    try {
      const r = await fetch("/api/ask", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ q }) });
      const j = (await r.json()) as { answer?: string; citations?: { headline: string; sources: string[] }[] };
      const answer = (j.answer ?? "").replace(/\*\*|\[\d+\]|^- /gm, "").replace(/\n+/g, " ");
      const src = (j.citations ?? []).slice(0, 3).map((c) => c.sources[0]).filter(Boolean);
      say(`${answer}${src.length ? `. Sources: ${[...new Set(src)].join(", ")}.` : ""}`);
    } catch { say(t("notUnderstood")); }
  }, [say, t]);

  const command = useCallback((raw: string) => {
    const c = raw.toLowerCase().trim().replace(/[.?!]$/, "");
    setHeard(raw);
    const has = (...w: string[]) => w.some((x) => c === x || c.startsWith(x + " ") || c.includes(" " + x));
    let m: RegExpMatchArray | null;
    if ((m = c.match(/^(?:ask|पूछो|पूछें)\s+(.+)/))) return ask(m[1]);
    if ((m = c.match(/(?:weather|मौसम)\s+(?:in|for|at|का|की)?\s*(.+)/)) && m[1] && !/^(?:here|today)$/.test(m[1])) {
      document.getElementById("weather")?.scrollIntoView({ behavior: "smooth", block: "start" });
      return window.dispatchEvent(new CustomEvent("kh-weather-search", { detail: { q: m[1].replace(/\s*(?:का|की)\s*$/, ""), speak: true } }));
    }
    if (has("weather", "मौसम")) {
      const w = document.getElementById("weather");
      w?.scrollIntoView({ behavior: "smooth", block: "start" });
      return say(w?.getAttribute("data-speak") ?? "");
    }
    if ((m = c.match(/(?:language|भाषा)\s+(?:to\s+)?(.+?)(?:\s+(?:करो|कर दो))?$/))) {
      const name = m[1].trim();
      const l = LANGS.find((x) => x.name.toLowerCase().startsWith(name) || x.native.toLowerCase() === name);
      if (l) { saveLanguage(l.code); router.refresh(); return say(l.native); }
    }
    if (has("next", "अगली", "अगला")) return move(1);
    if (has("previous", "back one", "पिछली", "पिछला")) return move(-1);
    if (has("open", "खोलो", "खोलें")) return (document.activeElement as HTMLElement | null)?.click();
    if (has("read", "पढ़ो", "पढ़ें", "सुनाओ")) return readCurrent();
    if (has("stop", "रुको", "बंद")) return stop();
    if (has("go back", "back", "वापस")) return history.back();
    if (has("top stories", "home", "headlines", "होम", "मुख्य")) return router.push("/");
    const tab = TABS.find((x) => c.includes(x.toLowerCase()) || c.includes(t(`tab.${x}`).toLowerCase()));
    if (tab) { router.push(tab === "Top" ? "/" : `/?tab=${encodeURIComponent(tab)}`); return say(t(`tab.${tab}`)); }
    say(t("notUnderstood"));
  }, [ask, move, readCurrent, router, say, stop, t]);

  const listen = useCallback(() => {
    const W = window as unknown as { SpeechRecognition?: new () => SR; webkitSpeechRecognition?: new () => SR };
    const Ctor = W.SpeechRecognition ?? W.webkitSpeechRecognition;
    if (!Ctor) return;
    speechSynthesis?.cancel();
    rec.current?.stop();
    const r = new Ctor();
    r.lang = lang.speech; r.interimResults = false; r.continuous = false;
    r.onresult = (e) => command(e.results[0][0].transcript);
    r.onend = () => setListening(false);
    r.onerror = () => setListening(false);
    rec.current = r;
    setListening(true); setHeard(t("listening"));
    try { r.start(); } catch { setListening(false); }
  }, [command, lang.speech, t]);

  // Alt+V toggles voice mode anywhere (announced via speech and a live region).
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.altKey && (e.key === "v" || e.key === "V")) {
        e.preventDefault();
        const next = !readA11y().voice;
        setA11y({ voice: next });
        if (next) say(t("voiceOn")); else { speechSynthesis?.cancel(); const u = new SpeechSynthesisUtterance(t("voiceOff")); u.lang = lang.speech; speechSynthesis?.speak(u); }
      }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [say, t, lang.speech]);

  // While on: speak focus, single-key shortcuts outside text fields.
  useEffect(() => {
    if (!on) return;
    const focus = (e: FocusEvent) => { if (e.target instanceof Element) say(describe(e.target, t)); };
    const keys = (e: KeyboardEvent) => {
      const tgt = e.target as HTMLElement;
      if (e.altKey || e.ctrlKey || e.metaKey || /^(INPUT|TEXTAREA|SELECT)$/.test(tgt.tagName) || tgt.isContentEditable) return;
      const k = e.key.toLowerCase();
      if (k === "j" || (k === "arrowdown" && tgt.closest("[data-story]"))) { e.preventDefault(); move(1); }
      else if (k === "k" || (k === "arrowup" && tgt.closest("[data-story]"))) { e.preventDefault(); move(-1); }
      else if (k === "r") { e.preventDefault(); readCurrent(); }
      else if (k === "s") { e.preventDefault(); stop(); }
      else if (k === "b") { e.preventDefault(); history.back(); }
      else if (k === "m" && canListen) { e.preventDefault(); listen(); }
    };
    document.addEventListener("focusin", focus);
    document.addEventListener("keydown", keys);
    return () => { document.removeEventListener("focusin", focus); document.removeEventListener("keydown", keys); };
  }, [on, say, t, move, readCurrent, stop, listen, canListen]);

  if (!on) return <div className="sr-only" aria-live="polite" />;
  return (
    <div className="fixed bottom-4 start-4 z-50 flex max-w-[min(70vw,420px)] items-end gap-2 print:hidden">
      {canListen && (
        <button type="button" onClick={listen} aria-label={t("speakCommand")} aria-pressed={listening}
          className={`morph state grid h-14 w-14 shrink-0 place-items-center [--r:18px] ${listening ? "bg-accent text-[var(--on-accent)]" : "bg-[var(--s3)] text-accent"}`}>
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
            <rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
          </svg>
        </button>
      )}
      <div className="rise min-w-0 rounded-[20px] bg-[var(--s3)] px-4 py-2.5 text-sm shadow-[0_12px_30px_-12px_rgba(0,0,0,.9)]" aria-hidden>
        <p className="font-mono text-[10px] uppercase tracking-[.18em] text-accent">{t("voiceMode")} · Alt+V</p>
        {heard && <p className="mt-1 line-clamp-2 text-fg/70"><span className="text-muted">{t("heard")}:</span> {heard}</p>}
        {said && <p className="mt-0.5 line-clamp-3 text-fg"><span className="text-muted">{t("speaking")}:</span> {said}</p>}
      </div>
    </div>
  );
}
