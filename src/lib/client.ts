"use client";
// Client-side helpers: anonymous IDs, event tracking, and the no-login personalisation profile.

function rid() {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

export function visitorId(): string {
  try {
    let v = localStorage.getItem("kh_vid");
    if (!v) { v = rid(); localStorage.setItem("kh_vid", v); localStorage.setItem("kh_first", String(Date.now())); }
    return v;
  } catch { return "anon"; }
}

export function sessionId(): string {
  try {
    const now = Date.now();
    const last = Number(sessionStorage.getItem("kh_last") || 0);
    let s = sessionStorage.getItem("kh_sid");
    if (!s || now - last > 30 * 60e3) { s = rid(); sessionStorage.setItem("kh_sid", s); }
    sessionStorage.setItem("kh_last", String(now));
    return s;
  } catch { return "anon"; }
}

export interface TrackEvent { type: string; cluster_id?: number; target?: string; value?: number; meta?: Record<string, unknown> }

let queue: TrackEvent[] = [];
let timer: ReturnType<typeof setTimeout> | null = null;

function flush(useBeacon = false) {
  if (!queue.length) return;
  const body = JSON.stringify({ v: visitorId(), s: sessionId(), path: location.pathname + location.search, ref: document.referrer || null, events: queue });
  queue = [];
  if (useBeacon && navigator.sendBeacon) navigator.sendBeacon("/api/track", new Blob([body], { type: "application/json" }));
  else fetch("/api/track", { method: "POST", body, headers: { "content-type": "application/json" }, keepalive: true }).catch(() => {});
}

export function track(e: TrackEvent, immediate = false) {
  if (typeof window === "undefined") return;
  queue.push(e);
  if (immediate) return flush(true);
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => flush(), 1500);
}

if (typeof window !== "undefined") {
  addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") flush(true); });
  addEventListener("pagehide", () => flush(true));
}

// ---- personalisation profile (stored only in the browser) ----
export interface Profile { cats: Record<string, number>; tags: Record<string, number>; muted: string[]; hidden: number[]; less: Record<string, number> }

export function getProfile(): Profile {
  try {
    const p = JSON.parse(localStorage.getItem("kh_profile") || "{}");
    return { cats: p.cats || {}, tags: p.tags || {}, muted: p.muted || [], hidden: p.hidden || [], less: p.less || {} };
  } catch { return { cats: {}, tags: {}, muted: [], hidden: [], less: {} }; }
}

export function saveProfile(p: Profile) {
  try { localStorage.setItem("kh_profile", JSON.stringify(p)); window.dispatchEvent(new Event("kh-profile")); } catch {}
}

/** Called when a user spends time on a story: dwell seconds become interest weight. */
export function learn(category: string, tags: string[], dwellSec: number) {
  const p = getProfile();
  const w = Math.min(3, dwellSec / 30);
  if (w <= 0) return;
  p.cats[category] = (p.cats[category] || 0) * 0.97 + w;
  for (const t of tags.slice(0, 4)) p.tags[t.toLowerCase()] = (p.tags[t.toLowerCase()] || 0) * 0.97 + w / 2;
  saveProfile(p);
}
