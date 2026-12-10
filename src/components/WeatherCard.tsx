"use client";
import { useEffect, useId, useRef, useState } from "react";
import type { Weather, WeatherKind } from "@/lib/today";
import { useLang, useT } from "./I18n";

type Place = { name: string; region?: string; lat: number; lon: number };
const RECENT_KEY = "kh_places";

export function WeatherIcon({ kind, isDay, className = "h-12 w-12" }: { kind: WeatherKind; isDay: boolean; className?: string }) {
  const sun = isDay ? "#e0a458" : "#d9d2c3";
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      {(kind === "clear" || kind === "partly") && (
        isDay ? (
          <g className="wx-sun">
            <circle cx="26" cy="26" r="11" fill={sun} />
            {Array.from({ length: 8 }).map((_, i) => (
              <rect key={i} x="25" y="6" width="2.5" height="7" rx="1.2" fill={sun} transform={`rotate(${i * 45} 26 26)`} />
            ))}
          </g>
        ) : (
          <path d="M34 14a14 14 0 1 0 12 20 11 11 0 0 1-12-20z" fill={sun} />
        )
      )}
      {kind !== "clear" && (
        <g className="wx-cloud">
          <path d="M20 46h26a9 9 0 0 0 0-18 13 13 0 0 0-25 3 7.5 7.5 0 0 0-1 15z" fill={kind === "storm" ? "#7a7369" : "#ece6da"} fillOpacity={kind === "partly" ? 0.92 : 1} />
        </g>
      )}
      {kind === "rain" && [24, 32, 40].map((x, i) => <rect key={x} className="wx-drop" style={{ animationDelay: `${i * 0.3}s` }} x={x} y="50" width="2" height="7" rx="1" fill="#a9c4d6" />)}
      {kind === "storm" && <path d="M33 47l-5 9h5l-3 7 8-11h-5l3-5z" fill="#e0a458" />}
      {kind === "snow" && [24, 32, 40].map((x, i) => <circle key={x} className="wx-drop" style={{ animationDelay: `${i * 0.3}s` }} cx={x} cy="53" r="2" fill="#fff" />)}
      {kind === "fog" && [48, 54].map((y) => <rect key={y} x="14" y={y} width="36" height="2.5" rx="1.2" fill="#d9d2c3" opacity=".7" />)}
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
  { name: "Delhi", lat: 28.61, lon: 77.21 }, { name: "Mumbai", lat: 19.08, lon: 72.88 }, { name: "Bengaluru", lat: 12.97, lon: 77.59 },
  { name: "Kolkata", lat: 22.57, lon: 88.36 }, { name: "Chennai", lat: 13.08, lon: 80.27 }, { name: "London", lat: 51.51, lon: -0.13 },
  { name: "New York", lat: 40.71, lon: -74.01 }, { name: "Tokyo", lat: 35.68, lon: 139.69 }, { name: "Dubai", lat: 25.2, lon: 55.27 },
];
const AQI_STOPS = ["#9fd8b0", "#e0c97a", "#e0a458", "#e8907c", "#d0839c", "#c25b5b"];
function aqiInfo(aqi: number) {
  const i = aqi <= 50 ? 0 : aqi <= 100 ? 1 : aqi <= 150 ? 2 : aqi <= 200 ? 3 : aqi <= 300 ? 4 : 5;
  return { color: AQI_STOPS[i], label: ["Good", "Moderate", "Unhealthy for some", "Unhealthy", "Very unhealthy", "Hazardous"][i] };
}

function Stat({ label, value, sub, children }: { label: string; value: React.ReactNode; sub?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="rounded-[18px] bg-[#1c1914] p-3">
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
  const input = useRef<HTMLInputElement>(null);
  const listId = useId();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  async function load(p: Place, remember = true, speak = false) {
    setBusy(true); setOpen(false); setQ(""); setSearching(false);
    try {
      const res = await fetch(`/api/weather?lat=${p.lat}&lon=${p.lon}&place=${encodeURIComponent(p.name)}`);
      if (!res.ok) throw new Error();
      const data = (await res.json()) as Weather;
      setW(data);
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
      // Restore the last place this reader picked, if it differs from the IP guess.
      if (r[0] && initial && r[0].name !== initial.place) load(r[0], false);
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
    setMsg(t("loading"));
    const ipFallback = async () => {
      setBusy(true);
      try { const d = (await fetch("/api/weather").then((r) => r.json())) as Weather; if (d.temp != null) { setW(d); setMsg(`${t("weatherFor")} ${d.place}`); } }
      finally { setBusy(false); }
    };
    if (!navigator.geolocation) return void ipFallback();
    navigator.geolocation.getCurrentPosition(async (pos) => {
      const { latitude: lat, longitude: lon } = pos.coords;
      const name = await fetch(`/api/places?lat=${lat}&lon=${lon}`).then((r) => r.json()).then((d) => d.name as string).catch(() => "My location");
      load({ name, lat, lon });
    }, () => void ipFallback(), { timeout: 8000, maximumAge: 600000 });
  }

  function onKey(e: React.KeyboardEvent) {
    if (e.key === "Escape") { setOpen(false); setSearching(false); return; }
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

  const chip = (on: boolean) => `morph state inline-flex h-9 shrink-0 items-center gap-1.5 px-3.5 text-[13px] ${on ? "bg-accent text-[#0c0b0a] font-semibold" : "bg-[#1c1914] text-fg/85"}`;
  const chips = [...recent, ...POPULAR.filter((p) => !recent.some((r) => r.name === p.name))].slice(0, 10);

  return (
    <section id="weather" aria-labelledby="wx-h" data-speak={w ? `${t("weatherFor")} ${w.place}: ${w.temp}°, ${w.label}. ${w.tip}` : undefined}
      className="relative flex scroll-mt-24 flex-col rounded-[28px] bg-[#15130f] p-5 md:p-6">
      <h2 id="wx-h" className="sr-only">{t("weather")}</h2>

      {/* The city is the control: tap it to search anywhere */}
      <div className="relative">
        {!searching ? (
          <button type="button" onClick={openSearch} aria-label={`${t("changeCity")}: ${w?.place ?? ""}`}
            className="state group -ml-2 flex max-w-full items-center gap-2.5 rounded-2xl px-2 py-1 text-left">
            <span className="display truncate text-[clamp(28px,3vw,40px)] leading-tight">{w?.place ?? t("weather")}</span>
            <span aria-hidden className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-accent/15 text-accent transition-transform duration-300 group-hover:rotate-12 group-hover:scale-110">
              <svg viewBox="0 0 24 24" className="h-4.5 w-4.5 h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><circle cx="10.5" cy="10.5" r="6.5" /><path d="M20 20l-4.6-4.6" /></svg>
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
              className="h-14 w-full rounded-full bg-[#24201a] px-5 text-lg outline-none ring-2 ring-accent/60 placeholder:text-muted" />
            {open && (
              <ul id={listId} role="listbox" className="absolute inset-x-0 top-16 z-30 overflow-hidden rounded-[20px] bg-[#24201a] py-1 shadow-2xl">
                {results.length ? results.map((p, i) => (
                  <li key={p.id} id={`${listId}-${i}`} role="option" aria-selected={i === active}
                    onMouseDown={(e) => { e.preventDefault(); load(p); }}
                    className={`cursor-pointer px-5 py-3 text-[15px] ${i === active ? "bg-accent/15 text-fg" : "text-fg/85 hover:bg-white/5"}`}>
                    {p.name} <span className="text-xs text-muted">{p.region}</span>
                  </li>
                )) : <li className="px-5 py-3 text-sm text-muted">{t("noPlaces")}</li>}
              </ul>
            )}
          </div>
        )}
      </div>

      <div className="no-scrollbar -mx-1 mt-3 flex flex-wrap gap-1.5 px-1" aria-label={t("recentPlaces")}>
        <button type="button" onClick={locate} className={chip(false)}><span aria-hidden className="text-accent">◎</span>{t("useLocation")}</button>
        {chips.map((p) => (
          <button key={p.name} type="button" onClick={() => load(p, true)} aria-pressed={w?.place === p.name} className={chip(w?.place === p.name)}>{p.name}</button>
        ))}
      </div>

      <p className="sr-only" aria-live="polite">{msg}</p>

      {w ? (
        <div className={`mt-5 flex flex-1 flex-col gap-5 transition-opacity duration-300 ${busy ? "opacity-50" : "opacity-100"}`} aria-busy={busy}>
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="font-mono text-[clamp(56px,6vw,84px)] font-light leading-none tracking-tight"><CountUp value={w.temp} />°</p>
              <p key={w.label + w.place} className="wx-swap mt-2 text-[15px] text-fg/85">{w.label} · {t("feels")} <CountUp value={w.feels} />° · <CountUp value={w.hi} />° / <CountUp value={w.lo} />°</p>
            </div>
            <span key={`${w.kind}${w.isDay}${w.place}`} className="wx-swap"><WeatherIcon kind={w.kind} isDay={w.isDay} className="h-24 w-24 shrink-0" /></span>
          </div>
          <p key={w.tip} className="wx-swap rounded-[18px] bg-accent/[.09] px-4 py-3 text-sm text-fg/90"><span aria-hidden className="mr-1.5 text-accent">✦</span>{w.tip}</p>

          <div>
            <h3 className="text-[11px] uppercase tracking-wider text-muted">{t("next12")}</h3>
            <ol key={w.place} className="mt-2 grid grid-cols-6 gap-1.5">
              {w.hourly.map((h, i) => (
                <li key={h.time} className="wx-swap flex flex-col items-center rounded-[14px] bg-[#1c1914] py-2 text-center" style={{ animationDelay: `${i * 25}ms` }}>
                  <span className="text-[10px] text-muted">{i === 0 ? t("now") : hhmm(h.time)}</span>
                  <WeatherIcon kind={h.kind} isDay={h.isDay} className="my-1 h-7 w-7" />
                  <span className="font-mono text-sm tabular-nums">{h.temp}°</span>
                  <span className="h-3.5 text-[10px] text-[#a9c4d6]">{h.rain >= 20 ? `${h.rain}%` : ""}</span>
                </li>
              ))}
            </ol>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-2 2xl:grid-cols-4">
            <Stat label={`${t("sunrise")} / ${t("sunset")}`} value={<>{hhmm(w.sunrise)}<span className="text-muted"> · </span>{hhmm(w.sunset)}</>} />
            <Stat label={t("wind")} value={<><CountUp value={w.wind} /> <span className="text-xs">km/h</span></>}
              sub={<span className="inline-flex items-center gap-1"><span aria-hidden className="inline-block transition-transform duration-700" style={{ transform: `rotate(${w.windDir + 180}deg)` }}>↑</span>{["N", "NE", "E", "SE", "S", "SW", "W", "NW"][Math.round(w.windDir / 45) % 8]}</span>} />
            <Stat label={t("uv")} value={w.uv} sub={uvWord(w.uv)} />
            <Stat label={`${t("humidity")} · ${t("rainChance")}`} value={<><CountUp value={w.humidity} />%<span className="text-muted"> · </span><CountUp value={w.rainChance} />%</>} />
          </div>

          {aqi && (
            <div className="rounded-[18px] bg-[#1c1914] p-3.5">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[11px] uppercase tracking-wider text-muted">{t("airQuality")} (US AQI)</span>
                <span className="text-xs" style={{ color: aqi.color }}>{aqi.label}</span>
              </div>
              <div className="mt-1 flex items-baseline gap-3">
                <span className="font-mono text-2xl" style={{ color: aqi.color }}><CountUp value={w.aqi ?? 0} /></span>
                {w.pm25 != null && <span className="text-xs text-muted">PM2.5 <b className="font-mono text-fg/85">{w.pm25}</b></span>}
                {w.pm10 != null && <span className="text-xs text-muted">PM10 <b className="font-mono text-fg/85">{w.pm10}</b></span>}
              </div>
              <div className="relative mt-2 h-1.5 rounded-full" aria-hidden style={{ background: `linear-gradient(90deg, ${AQI_STOPS.join(",")})` }}>
                <span className="absolute -top-1 h-3.5 w-1 -translate-x-1/2 rounded-full bg-fg shadow transition-[left] duration-700" style={{ left: `${Math.min(100, ((w.aqi ?? 0) / 300) * 100)}%` }} />
              </div>
            </div>
          )}

          <div className="mt-auto">
            <h3 className="text-[11px] uppercase tracking-wider text-muted">{t("next5")}</h3>
            <ul className="mt-1 divide-y divide-line">
              {w.daily.map((d) => (
                <li key={d.date} className="grid grid-cols-[3.2rem_1.75rem_2.4rem_1fr_2.4rem] items-center gap-2 py-2 text-sm">
                  <span className="text-fg/85">{dayName(d.date)}</span>
                  <WeatherIcon kind={d.kind} isDay className="h-6 w-6" />
                  <span className="text-right font-mono tabular-nums text-muted">{d.lo}°</span>
                  <span className="relative h-1.5 rounded-full bg-white/10" aria-hidden>
                    <span className="absolute inset-y-0 rounded-full bg-gradient-to-r from-[#a9c4d6] to-accent transition-all duration-700"
                      style={{ left: `${((d.lo - minLo) / span) * 100}%`, right: `${100 - ((d.hi - minLo) / span) * 100}%` }} />
                  </span>
                  <span className="font-mono tabular-nums">{d.hi}°</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : (
        <div className="mt-6 space-y-3" aria-hidden><div className="skeleton h-20 w-40" /><div className="skeleton h-24" /><div className="skeleton h-40" /></div>
      )}
    </section>
  );
}
