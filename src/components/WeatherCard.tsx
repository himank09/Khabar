"use client";
import { startTransition, useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { Weather, WeatherKind } from "@/lib/today";
import { useLang, useT } from "./I18n";
import { saveLocation } from "./location";

type Place = { name: string; region?: string; cc?: string; lat: number; lon: number };

const RECENT_KEY = "kh_places";

/** Layered, "3D" weather icon: lit gradients, a soft contact shadow, back and front clouds drifting at different depths. */
export function WeatherIcon({ kind, isDay, className = "h-12 w-12" }: { kind: WeatherKind; isDay: boolean; className?: string }) {
  const id = useId().replace(/:/g, "");
  const cloudy = kind !== "clear";
  return (
    <svg viewBox="0 0 64 64" className={`wx-icon overflow-visible ${className}`} aria-hidden>
      <defs>
        <radialGradient id={`${id}s`} cx="38%" cy="35%" r="70%"><stop offset="0" stopColor="#ffe3a8" /><stop offset=".55" stopColor="#f0b35c" /><stop offset="1" stopColor="#c9822e" /></radialGradient>
        <radialGradient id={`${id}g`}><stop offset="0" stopColor="#f0b35c" stopOpacity=".55" /><stop offset="1" stopColor="#f0b35c" stopOpacity="0" /></radialGradient>
        <radialGradient id={`${id}m`} cx="35%" cy="30%" r="75%"><stop offset="0" stopColor="#fbf6ea" /><stop offset="1" stopColor="#b9b2a4" /></radialGradient>
        <linearGradient id={`${id}c`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={kind === "storm" ? "#9a9286" : "#ffffff"} /><stop offset="1" stopColor={kind === "storm" ? "#5d574f" : "#cfc8bb"} /></linearGradient>
        <linearGradient id={`${id}b`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#d8d1c4" /><stop offset="1" stopColor="#8f897e" /></linearGradient>
      </defs>
      <ellipse cx="32" cy="60" rx="18" ry="2.6" fill="#000" opacity=".35" />
      {(kind === "clear" || kind === "partly") && (isDay ? (
        <g transform={cloudy ? "translate(-4 -4)" : undefined}>
          <circle cx="28" cy="26" r="20" fill={`url(#${id}g)`} className="wx-pulse" />
          <g className="wx-sun">{Array.from({ length: 8 }).map((_, i) => <rect key={i} x="26.8" y="3" width="2.6" height="7" rx="1.3" fill="#f0b35c" transform={`rotate(${i * 45} 28 26)`} />)}</g>
          <circle cx="28" cy="26" r="11" fill={`url(#${id}s)`} />
        </g>
      ) : (
        <g transform={cloudy ? "translate(-4 -4)" : undefined}><circle cx="30" cy="26" r="18" fill={`url(#${id}g)`} opacity=".4" /><path d="M36 12a14 14 0 1 0 12 20 11 11 0 0 1-12-20z" fill={`url(#${id}m)`} /></g>
      ))}
      {cloudy && kind !== "partly" && <path className="wx-cloud-back" d="M30 36h20a7 7 0 0 0 0-14 10 10 0 0 0-19 2 6 6 0 0 0-1 12z" fill={`url(#${id}b)`} opacity=".9" />}
      {cloudy && (
        <g className="wx-cloud" style={{ filter: "drop-shadow(0 3px 2.5px rgba(0,0,0,.35))" }}>
          <path d="M16 48h28a9 9 0 0 0 0-18 13 13 0 0 0-25 3 7.5 7.5 0 0 0-3 15z" fill={`url(#${id}c)`} />
          <path d="M19 34a11 11 0 0 1 9-6" stroke="#fff" strokeOpacity=".8" strokeWidth="1.6" fill="none" strokeLinecap="round" />
        </g>
      )}
      {kind === "rain" && [22, 30, 38].map((x, i) => <rect key={x} className="wx-drop" style={{ animationDelay: `${i * 0.3}s` }} x={x} y="51" width="2.2" height="7" rx="1.1" fill="#8fb8d6" />)}
      {kind === "storm" && <path d="M31 47l-5 9h5l-3 7 8-11h-5l3-5z" fill="#f0b35c" className="wx-flash" />}
      {kind === "snow" && [22, 30, 38].map((x, i) => <circle key={x} className="wx-drop" style={{ animationDelay: `${i * 0.3}s` }} cx={x} cy="54" r="2" fill="#fff" />)}
      {kind === "fog" && [50, 55].map((y, i) => <rect key={y} className="wx-cloud-back" style={{ animationDelay: `${i * 0.8}s` }} x="12" y={y} width="40" height="2.6" rx="1.3" fill="#d9d2c3" opacity=".7" />)}
    </svg>
  );
}

const hhmm = (iso: string) => iso.slice(11, 16);

/** Animates a number from its previous value to the new one (springy ease), so switching cities feels alive. */
function CountUp({ value }: { value: number }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const start = from.current, end = value;
    if (start === end || document.documentElement.classList.contains("a11y-motion") || matchMedia("(prefers-reduced-motion: reduce)").matches) { setShown(end); from.current = end; return; }
    let raf = 0; const t0 = performance.now(), dur = 700;
    const step = (now: number) => {
      const p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 3);
      setShown(Math.round(start + (end - start) * e));
      if (p < 1) raf = requestAnimationFrame(step); else from.current = end;
    };
    raf = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(raf); from.current = end; };
  }, [value]);
  return <span className="tabular-nums">{shown}</span>;
}

const POPULAR: Place[] = [
  { name: "Delhi", region: "Delhi", cc: "IN", lat: 28.61, lon: 77.21 }, { name: "Mumbai", region: "Maharashtra", cc: "IN", lat: 19.08, lon: 72.88 }, { name: "Bengaluru", region: "Karnataka", cc: "IN", lat: 12.97, lon: 77.59 },
  { name: "Kolkata", region: "West Bengal", cc: "IN", lat: 22.57, lon: 88.36 }, { name: "Chennai", region: "Tamil Nadu", cc: "IN", lat: 13.08, lon: 80.27 }, { name: "London", lat: 51.51, lon: -0.13 },
  { name: "New York", lat: 40.71, lon: -74.01 }, { name: "Tokyo", lat: 35.68, lon: 139.69 }, { name: "Dubai", lat: 25.2, lon: 55.27 },
];
const AQI_STOPS = ["#9fd8b0", "#e0c97a", "#e0a458", "#e8907c", "#d0839c", "#c25b5b"];
function aqiInfo(aqi: number) {
  const i = aqi <= 50 ? 0 : aqi <= 100 ? 1 : aqi <= 150 ? 2 : aqi <= 200 ? 3 : aqi <= 300 ? 4 : 5;
  return { color: AQI_STOPS[i], key: `aqi${i}` };
}

function Stat({ label, value, sub, children }: { label: string; value: React.ReactNode; sub?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="rounded-[18px] bg-[var(--s2)] p-3">
      <div className="text-[11px] uppercase tracking-wider text-muted">{label}</div>
      <div className="mt-1 font-mono text-lg tabular-nums">{value}</div>
      {sub && <div className="text-xs text-muted">{sub}</div>}
      {children}
    </div>
  );
}

/**
 * Weather for any place on earth: search with autocomplete, "use my location", recent places.
 * Everything below the search box re-renders client-side from /api/weather.
 */
export function WeatherCard({ initial }: { initial: Weather | null }) {
  const t = useT();
  const lang = useLang();
  const [w, setW] = useState<Weather | null>(initial);
  const [busy, setBusy] = useState(false);
  const [q, setQ] = useState("");
  const [results, setResults] = useState<(Place & { id: number })[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [recent, setRecent] = useState<Place[]>([]);
  const [msg, setMsg] = useState("");
  const [searching, setSearching] = useState(false);
  const [more, setMore] = useState(false);
  const [locating, setLocating] = useState(false);
  const [locErr, setLocErr] = useState("");
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const listId = useId();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  async function load(p: Place, remember = true, speak = false, src: "gps" | "search" = "search") {
    setBusy(true); setOpen(false); setQ(""); setSearching(false);
    try {
      const res = await fetch(`/api/weather?lat=${p.lat}&lon=${p.lon}&place=${encodeURIComponent(p.name)}&lang=${lang.code}`);
      if (!res.ok) throw new Error();
      const data = (await res.json()) as Weather;
      setW({ ...data, source: src });
      saveLocation(p, src);
      // Near you and the local news panel are rendered on the server from the saved place: refresh them quietly.
      startTransition(() => router.refresh());
      const said = `${t("weatherFor")} ${p.name}: ${data.temp}°, ${data.label}. ${data.tip}`;
      setMsg(said);
      if (speak) window.dispatchEvent(new CustomEvent("kh-say", { detail: said }));
      if (remember) {
        setRecent((prev) => {
          const next = [p, ...prev.filter((x) => x.name !== p.name)].slice(0, 5);
          try { localStorage.setItem(RECENT_KEY, JSON.stringify(next)); } catch {}
          return next;
        });
      }
    } catch { setMsg("Couldn't load that place. Try again."); }
    finally { setBusy(false); }
  }

  useEffect(() => {
    try {
      const r = JSON.parse(localStorage.getItem(RECENT_KEY) || "[]") as Place[];
      setRecent(r);
      // Older visits saved places only in localStorage: move the last one into the cookie the server reads.
      if (initial?.source === "ip" && !localStorage.getItem("kh_loc") && r[0]) load(r[0], false);
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);


  // Voice mode: "weather in Paris"
  useEffect(() => {
    const h = async (e: Event) => {
      const { q: place, speak } = (e as CustomEvent<{ q: string; speak?: boolean }>).detail;
      const r = await fetch(`/api/places?q=${encodeURIComponent(place)}&lang=${lang.code}`).then((x) => x.json()).catch(() => ({}));
      const p = r.results?.[0];
      if (p) load(p, true, speak); else if (speak) window.dispatchEvent(new CustomEvent("kh-say", { detail: t("noPlaces") }));
    };
    window.addEventListener("kh-weather-search", h);
    return () => window.removeEventListener("kh-weather-search", h);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang.code]);

  function openSearch() { setSearching(true); requestAnimationFrame(() => input.current?.focus()); }

  function onType(v: string) {
    setQ(v); setActive(-1);
    if (timer.current) clearTimeout(timer.current);
    if (v.trim().length < 2) { setResults([]); setOpen(false); return; }
    timer.current = setTimeout(async () => {
      try {
        const r = await fetch(`/api/places?q=${encodeURIComponent(v.trim())}&lang=${lang.code}`).then((x) => x.json());
        setResults(r.results ?? []); setOpen(true);
      } catch {}
    }, 220);
  }

  function locate() {
    if (!navigator.geolocation) { setMsg(t("locUnsupported")); openSearch(); return; }
    setLocating(true); setLocErr(""); setMsg(t("locFinding"));
    navigator.geolocation.getCurrentPosition(async (pos) => {
      const { latitude: lat, longitude: lon } = pos.coords;
      const r = await fetch(`/api/places?lat=${lat}&lon=${lon}`).then((x) => x.json()).catch(() => ({} as { name?: string; region?: string; cc?: string }));
      setLocating(false);
      await load({ name: r.name || t("myLocation"), region: r.region, cc: r.cc, lat, lon }, true, false, "gps");
    }, (err) => {
      setLocating(false);
      // Never fall back to the network guess silently: say why, and offer search instead.
      const m = err.code === 1 ? t("locDenied") : t("locFailed");
      setMsg(m); setLocErr(m);
      openSearch();
    }, { enableHighAccuracy: true, timeout: 10000, maximumAge: 120000 });
  }

  function onKey(e: React.KeyboardEvent) {
    if (e.key === "Escape") { setOpen(false); setSearching(false); return; }
    if (e.key === "Enter" && (!open || !results.length) && q.trim().length >= 2) {
      // Enter before the suggestions arrive: search now and take the best match.
      e.preventDefault();
      fetch(`/api/places?q=${encodeURIComponent(q.trim())}&lang=${lang.code}`).then((x) => x.json()).then((r) => {
        if (r.results?.[0]) load(r.results[0]); else { setMsg(t("noPlaces")); setLocErr(t("noPlaces")); }
      }).catch(() => {});
      return;
    }
    if (!open || !results.length) return;
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => (a + 1) % results.length); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => (a <= 0 ? results.length - 1 : a - 1)); }
    else if (e.key === "Enter") { e.preventDefault(); const p = results[active >= 0 ? active : 0]; if (p) load(p); }
    else if (e.key === "Escape") { setOpen(false); setSearching(false); }
  }

  const uvWord = (uv: number) => t(uv < 3 ? "uvLow" : uv < 6 ? "uvModerate" : uv < 8 ? "uvHigh" : uv < 11 ? "uvVeryHigh" : "uvExtreme");
  const dayName = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString(lang.code, { weekday: "short" });
  const aqi = w?.aqi != null ? aqiInfo(w.aqi) : null;
  const span = w ? Math.max(...w.daily.map((d) => d.hi), w.hi) - Math.min(...w.daily.map((d) => d.lo), w.lo) || 1 : 1;
  const minLo = w ? Math.min(...w.daily.map((d) => d.lo), w.lo) : 0;

  const chip = (on: boolean) => `morph state inline-flex h-8 shrink-0 items-center gap-1.5 px-3 text-[12.5px] ${on ? "bg-accent text-[var(--on-accent)] font-semibold" : "bg-[var(--s2)] text-fg/85"}`;
  const chips = [...recent, ...POPULAR.filter((p) => !recent.some((r) => r.name === p.name))].slice(0, 10);
  const L = w ? sourceLinks(w) : null;
  const src = (href: string | undefined, name: string, label: string, cls: string, children: React.ReactNode) => (
    <a href={href} target="_blank" rel="noopener noreferrer" title={`${label} · ${t("openSource")}: ${name}`} className={`state ${cls}`}>{children}<span className="sr-only"> ({t("openSource")}: {name})</span></a>
  );
  const pill = (href: string | undefined, name: string, label: string, value: React.ReactNode, icon: string) =>
    src(href, name, label, "tilt-sm inline-flex h-9 items-center gap-1.5 rounded-full bg-[var(--s2)] px-3 text-[12.5px] text-fg/90", <><span aria-hidden className="text-accent">{icon}</span><span className="text-muted">{label}</span><b className="font-mono font-medium tabular-nums">{value}</b></>);

  return (
    <section id="weather" aria-labelledby="wx-h" data-speak={w ? `${t("weatherFor")} ${w.place}: ${w.temp}°, ${w.label}. ${w.tip}` : undefined}
      className="tilt-card relative scroll-mt-24 rounded-[28px] bg-[var(--s1)] p-4 md:p-5">
      <h2 id="wx-h" className="sr-only">{t("weather")}</h2>
      <p className="sr-only" aria-live="polite">{msg}</p>

      <div className="grid items-center gap-4 lg:grid-cols-[minmax(0,300px)_minmax(0,1fr)]">
        {/* left: place, temperature, icon */}
        <div className="min-w-0">
          <div className="relative">
            {!searching ? (
              <button type="button" onClick={openSearch} aria-label={`${t("changeCity")}: ${w?.place ?? ""}`}
                className="state group -ml-2 flex max-w-full items-center gap-2 rounded-2xl px-2 py-0.5 text-left">
                <span className="display truncate text-[28px] leading-tight">{w?.place ?? t("weather")}</span>
                <span aria-hidden className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-accent/15 text-accent transition-transform duration-300 group-hover:rotate-12 group-hover:scale-110">
                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><circle cx="10.5" cy="10.5" r="6.5" /><path d="M20 20l-4.6-4.6" /></svg>
                </span>
              </button>
            ) : (
              <div className="rise">
                <label htmlFor="wx-search" className="sr-only">{t("searchPlace")}</label>
                <input id="wx-search" ref={input} value={q} onChange={(e) => onType(e.target.value)} onKeyDown={onKey} onFocus={() => results.length && setOpen(true)}
                  onBlur={() => setTimeout(() => { setOpen(false); if (!q) setSearching(false); }, 180)}
                  role="combobox" aria-expanded={open} aria-controls={listId} aria-autocomplete="list"
                  aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
                  placeholder={t("searchPlace")} autoComplete="off"
                  className="h-11 w-full rounded-full bg-[var(--s3)] px-4 text-base outline-none ring-2 ring-accent/60 placeholder:text-muted" />
                {open && (
                  <ul id={listId} role="listbox" className="absolute inset-x-0 top-12 z-30 overflow-hidden rounded-[20px] bg-[var(--s3)] py-1 shadow-2xl">
                    {results.length ? results.map((p, i) => (
                      <li key={p.id} id={`${listId}-${i}`} role="option" aria-selected={i === active}
                        onMouseDown={(e) => { e.preventDefault(); load(p); }}
                        className={`cursor-pointer px-4 py-2.5 text-[15px] ${i === active ? "bg-accent/15 text-fg" : "text-fg/85 hover:bg-white/5"}`}>
                        {p.name} <span className="text-xs text-muted">{p.region}</span>
                      </li>
                    )) : <li className="px-4 py-2.5 text-sm text-muted">{t("noPlaces")}</li>}
                  </ul>
                )}
              </div>
            )}
          </div>
          {w && (
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px]">
              {w.source === "ip" ? (
                <>
                  <span className="text-muted">{t("locApprox")}</span>
                  <button type="button" onClick={locate} disabled={locating} className="state inline-flex items-center gap-1 rounded-full bg-accent px-2.5 py-1 font-semibold text-[var(--on-accent)] disabled:opacity-60">
                    <span aria-hidden>◎</span>{locating ? t("locFinding") : t("locUseExact")}
                  </button>
                </>
              ) : (
                <span className="text-muted">{w.source === "gps" ? t("locFromDevice") : t("locSaved")}</span>
              )}
              <button type="button" onClick={openSearch} className="text-accent underline underline-offset-2">{t("changeLocation")}</button>
              {locErr && <span role="alert" className="basis-full text-[var(--t-false)]">{locErr}</span>}
            </div>
          )}
          {w ? (
            <div className={`mt-1 flex items-center gap-3 transition-opacity duration-300 ${busy ? "opacity-50" : ""}`} aria-busy={busy}>
              {src(L!.point, "Windy (ECMWF)", t("forecast"), "tilt-sm -ml-1 flex items-center gap-2 rounded-2xl px-1 py-1",
                <>
                  <span key={`${w.kind}${w.isDay}${w.place}`} className="wx-swap wx-3d"><WeatherIcon kind={w.kind} isDay={w.isDay} className="h-[72px] w-[72px]" /></span>
                  <span>
                    <span className="block font-mono text-[52px] font-light leading-none tracking-tight"><CountUp value={w.temp} />°</span>
                    <span key={w.label + w.place} className="wx-swap mt-1 block text-[13px] text-fg/80">{w.label} · <CountUp value={w.hi} />°/<CountUp value={w.lo} />°</span>
                  </span>
                </>)}
            </div>
          ) : <div className="skeleton mt-2 h-20 w-56" aria-hidden />}
        </div>

        {/* right: next hours, metric pills */}
        {w && L && (
          <div className="min-w-0 space-y-3">
            <ol key={w.place} className="grid grid-cols-8 gap-1" aria-label={t("next12")}>
              {w.hourly.slice(0, 8).map((h, i) => (
                <li key={h.time} className={`wx-swap ${i > 5 ? "hidden sm:block" : ""}`} style={{ animationDelay: `${i * 25}ms` }}>
                  {src(L.point, "Windy (ECMWF)", `${i === 0 ? t("now") : hhmm(h.time)} ${h.temp}°`, "tilt-sm flex flex-col items-center rounded-[14px] bg-[var(--s2)] py-1.5 text-center",
                    <>
                      <span className="text-[10px] text-muted">{i === 0 ? t("now") : hhmm(h.time)}</span>
                      <WeatherIcon kind={h.kind} isDay={h.isDay} className="my-0.5 h-6 w-6" />
                      <span className="font-mono text-[13px] tabular-nums">{h.temp}°</span>
                    </>)}
                </li>
              ))}
            </ol>
            <div className="flex flex-wrap gap-1.5">
              {pill(L.humidity, "Windy", t("humidity"), <><CountUp value={w.humidity} />%</>, "💧")}
              {pill(L.wind, "Windy", t("wind"), <><CountUp value={w.wind} /> km/h <span aria-hidden className="inline-block transition-transform duration-700" style={{ transform: `rotate(${w.windDir + 180}deg)` }}>↑</span></>, "≋")}
              {pill(L.rain, "Windy", t("rainChance"), <><CountUp value={w.rainChance} />%</>, "☂")}
              {pill(L.uv, "Windy", t("uv"), <>{w.uv} · {uvWord(w.uv)}</>, "☀")}
              {aqi && pill(L.aqi, "WAQI (aqicn.org)", "AQI", <span className="aqi-c" style={{ ["--aqi" as string]: aqi.color }}><CountUp value={w.aqi ?? 0} /> · {t(aqi.key)}</span>, "◍")}
              {pill(L.sun, "timeanddate.com", `${t("sunrise")}/${t("sunset")}`, <>{hhmm(w.sunrise)}–{hhmm(w.sunset)}</>, "◐")}
            </div>
          </div>
        )}
      </div>

      {/* city chips + "More" */}
      <div className="mt-3 flex flex-wrap items-center gap-1.5" aria-label={t("recentPlaces")}>
        <button type="button" onClick={locate} className={chip(false)}><span aria-hidden className="text-accent">◎</span>{t("useLocation")}</button>
        {chips.slice(0, 6).map((p) => (
          <button key={p.name} type="button" onClick={() => load(p, true)} aria-pressed={w?.place === p.name} className={chip(w?.place === p.name)}>{p.name}</button>
        ))}
        {w && (
          <button type="button" onClick={() => setMore((m) => !m)} aria-expanded={more} aria-controls="wx-more"
            className="morph state ml-auto inline-flex h-8 items-center gap-1.5 bg-accent/15 px-3.5 text-[12.5px] font-semibold text-accent">
            {more ? t("less") : t("more")} <span aria-hidden className={`inline-block transition-transform duration-300 ${more ? "rotate-180" : ""}`}>▾</span>
          </button>
        )}
      </div>

      {/* the drawer: tip, 5 days, air detail, all sources */}
      {w && L && (
        <div id="wx-more" className={`grid transition-[grid-template-rows,opacity] duration-500 ease-[cubic-bezier(.05,.7,.1,1)] ${more ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`} aria-hidden={!more} inert={!more}>
          <div className="min-h-0 overflow-hidden">
            <div className="mt-4 grid gap-4 border-t border-line pt-4 md:grid-cols-2">
              <div>
                <p className="rounded-[16px] bg-accent/[.09] px-3.5 py-2.5 text-sm text-fg/90"><span aria-hidden className="mr-1.5 text-accent">✦</span>{w.tip}</p>
                {aqi && src(L.aqi, "WAQI (aqicn.org)", t("airQuality"), "tilt-sm mt-2 block rounded-[16px] bg-[var(--s2)] p-3",
                  <>
                    <span className="flex items-baseline justify-between gap-2 text-[11px] uppercase tracking-wider text-muted">{t("airQuality")} (US AQI)<span className="aqi-c normal-case" style={{ ["--aqi" as string]: aqi.color }}>{t(aqi.key)}</span></span>
                    <span className="mt-1 flex items-baseline gap-3"><span className="aqi-c font-mono text-2xl" style={{ ["--aqi" as string]: aqi.color }}>{w.aqi}</span>
                      {w.pm25 != null && <span className="text-xs text-muted">PM2.5 <b className="font-mono text-fg/85">{w.pm25}</b></span>}
                      {w.pm10 != null && <span className="text-xs text-muted">PM10 <b className="font-mono text-fg/85">{w.pm10}</b></span>}</span>
                    <span className="relative mt-2 block h-1.5 rounded-full" aria-hidden style={{ background: `linear-gradient(90deg, ${AQI_STOPS.join(",")})` }}>
                      <span className="absolute -top-1 h-3.5 w-1 -translate-x-1/2 rounded-full bg-fg shadow" style={{ left: `${Math.min(100, ((w.aqi ?? 0) / 300) * 100)}%` }} />
                    </span>
                  </>)}
              </div>
              <ul className="divide-y divide-line" aria-label={t("next5")}>
                {w.daily.map((d) => (
                  <li key={d.date}>
                    {src(L.point, "Windy (ECMWF)", `${dayName(d.date)} ${d.hi}°/${d.lo}°`, "grid grid-cols-[3.2rem_1.75rem_2.4rem_1fr_2.4rem] items-center gap-2 rounded-lg py-1.5 text-sm",
                      <>
                        <span className="text-fg/85">{dayName(d.date)}</span>
                        <WeatherIcon kind={d.kind} isDay className="h-6 w-6" />
                        <span className="text-right font-mono tabular-nums text-muted">{d.lo}°</span>
                        <span className="relative h-1.5 rounded-full bg-white/10" aria-hidden>
                          <span className="absolute inset-y-0 rounded-full bg-gradient-to-r from-[#a9c4d6] to-accent" style={{ left: `${((d.lo - minLo) / span) * 100}%`, right: `${100 - ((d.hi - minLo) / span) * 100}%` }} />
                        </span>
                        <span className="font-mono tabular-nums">{d.hi}°</span>
                      </>)}
                  </li>
                ))}
              </ul>
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {chips.slice(6).map((p) => <button key={p.name} type="button" onClick={() => load(p, true)} className={chip(w.place === p.name)}>{p.name}</button>)}
            </div>
          </div>
        </div>
      )}

      <p className="mt-3 text-[11px] leading-relaxed text-muted">
        {t("wxData")}{L?.imd && <> · <a href={L.imd} target="_blank" rel="noopener noreferrer" className="text-accent underline underline-offset-2">IMD ({t("official")}) ↗</a></>}
      </p>
    </section>
  );
}

/** Where each value can be checked: precise, coordinate-based pages. */
function sourceLinks(w: Weather) {
  const la = w.lat.toFixed(3), lo = w.lon.toFixed(3);
  const india = w.lat > 6 && w.lat < 37.5 && w.lon > 68 && w.lon < 97.5;
  return {
    point: `https://www.windy.com/${la}/${lo}?${la},${lo},10`,
    humidity: `https://www.windy.com/-Humidity-rh?rh,${la},${lo},10`,
    wind: `https://www.windy.com/-Wind-wind?wind,${la},${lo},10`,
    rain: `https://www.windy.com/-Rain-thunder-rain?rain,${la},${lo},10`,
    uv: `https://www.windy.com/-UV-index-uvindex?uvindex,${la},${lo},10`,
    aqi: `https://aqicn.org/map/world/#@g/${la}/${lo}/10z`,
    sun: `https://www.timeanddate.com/sun/@${la},${lo}`,
    imd: india ? "https://mausam.imd.gov.in/" : null,
  };
}
