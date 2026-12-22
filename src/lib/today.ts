import { headers } from "next/headers";
import { savedPlace } from "./loc";
import { cached, getJson, l1Cached } from "./cache";
import { generate, hasLLM } from "./llm";
import { ensureSchema, sql } from "./db";
import { guard } from "./fallback";
import { getFeed } from "./queries";

/* ---------------------------------------------------------------- weather */

export type WeatherKind = "clear" | "partly" | "cloudy" | "fog" | "rain" | "storm" | "snow";

export interface Weather {
  place: string;
  /** where the place came from: the reader's GPS, a search/chip, or the network (approximate) */
  source?: "gps" | "search" | "ip";
  lat: number;
  lon: number;
  tz: string;
  temp: number;
  feels: number;
  code: number;
  isDay: boolean;
  hi: number;
  lo: number;
  humidity: number;
  wind: number;
  windDir: number;
  uv: number;
  rainChance: number;
  sunrise: string;
  sunset: string;
  aqi: number | null;
  pm25: number | null;
  pm10: number | null;
  label: string;
  kind: WeatherKind;
  hourly: { time: string; temp: number; kind: WeatherKind; isDay: boolean; rain: number }[];
  daily: { date: string; hi: number; lo: number; kind: WeatherKind; rain: number }[];
  tip: string;
}

export function wmo(code: number): { label: string; kind: WeatherKind } {
  if (code === 0) return { label: "Clear", kind: "clear" };
  if (code <= 2) return { label: "Partly cloudy", kind: "partly" };
  if (code === 3) return { label: "Overcast", kind: "cloudy" };
  if (code === 45 || code === 48) return { label: "Fog", kind: "fog" };
  if (code >= 51 && code <= 67) return { label: code >= 61 ? "Rain" : "Drizzle", kind: "rain" };
  if (code >= 71 && code <= 77) return { label: "Snow", kind: "snow" };
  if (code >= 80 && code <= 82) return { label: "Showers", kind: "rain" };
  if (code >= 85 && code <= 86) return { label: "Snow showers", kind: "snow" };
  if (code >= 95) return { label: "Thunderstorm", kind: "storm" };
  return { label: "Fair", kind: "partly" };
}

export async function visitorPlace(): Promise<{ lat: number; lon: number; place: string; source: "gps" | "search" | "ip" }> {
  const saved = await savedPlace();
  if (saved) return { lat: saved.lat, lon: saved.lon, place: saved.name, source: saved.src };
  const h = await headers();
  const dec = (v: string | null) => { try { return v ? decodeURIComponent(v) : null; } catch { return v; } };
  const lat = Number(h.get("x-vercel-ip-latitude"));
  const lon = Number(h.get("x-vercel-ip-longitude"));
  const city = dec(h.get("x-vercel-ip-city"));
  if (Number.isFinite(lat) && Number.isFinite(lon) && (lat || lon)) return { lat, lon, place: city || "Your area", source: "ip" };
  return { lat: 28.61, lon: 77.21, place: "New Delhi", source: "ip" };
}

function weatherTip(w: Pick<Weather, "temp" | "feels" | "uv" | "aqi" | "rainChance" | "wind" | "kind" | "hi" | "lo">): string {
  if (w.aqi != null && w.aqi > 200) return "Air is very poor: keep windows shut and wear an N95 if you head out.";
  if (w.kind === "storm") return "Thunderstorms around: stay indoors when you hear thunder.";
  if (w.rainChance >= 60 || w.kind === "rain") return "Carry an umbrella; rain is likely today.";
  if (w.aqi != null && w.aqi > 150) return "Unhealthy air: skip the outdoor run and mask up outside.";
  if (w.feels >= 38) return "Very hot: drink water often and avoid the afternoon sun.";
  if (w.uv >= 8) return "UV is very high around noon: sunscreen, sunglasses and shade.";
  if (w.lo <= 5) return "Cold night ahead: layer up before you head out.";
  if (w.kind === "fog") return "Fog cuts visibility: drive slow and use low beams.";
  if (w.wind >= 35) return "Gusty winds: secure loose things on balconies.";
  if (w.aqi != null && w.aqi > 100) return "Air is so-so: sensitive groups should limit long outdoor effort.";
  return "A good day to be outside.";
}

/** Full conditions for any point on earth, from Open-Meteo (no key). Cached 10 min per ~10 km cell. */
export async function getWeatherAt(lat: number, lon: number, place: string): Promise<Weather | null> {
  const key = `wx2:${lat.toFixed(1)},${lon.toFixed(1)}`;
  const v = await cached<Omit<Weather, "place">>(key, 10 * 60e3, async () => {
    const [w, a] = await Promise.all([
      getJson<{
        timezone: string; utc_offset_seconds: number;
        current: { time: string; temperature_2m: number; apparent_temperature: number; weather_code: number; is_day: number; relative_humidity_2m: number; wind_speed_10m: number; wind_direction_10m: number; uv_index?: number };
        hourly: { time: string[]; temperature_2m: number[]; weather_code: number[]; is_day: number[]; precipitation_probability: number[] };
        daily: { time: string[]; temperature_2m_max: number[]; temperature_2m_min: number[]; weather_code: number[]; sunrise: string[]; sunset: string[]; uv_index_max: number[]; precipitation_probability_max: number[] };
      }>(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,apparent_temperature,weather_code,is_day,relative_humidity_2m,wind_speed_10m,wind_direction_10m,uv_index&hourly=temperature_2m,weather_code,is_day,precipitation_probability&daily=temperature_2m_max,temperature_2m_min,weather_code,sunrise,sunset,uv_index_max,precipitation_probability_max&timezone=auto&forecast_days=6`),
      getJson<{ current: { us_aqi: number; pm2_5: number; pm10: number } }>(`https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&current=us_aqi,pm2_5,pm10`).catch(() => null),
    ]);
    const c = w.current;
    const nowIdx = Math.max(0, w.hourly.time.findIndex((t) => t >= c.time.slice(0, 13)));
    const hourly = w.hourly.time.slice(nowIdx, nowIdx + 12).map((t, i) => {
      const j = nowIdx + i;
      return { time: t, temp: Math.round(w.hourly.temperature_2m[j]), kind: wmo(w.hourly.weather_code[j]).kind, isDay: w.hourly.is_day[j] === 1, rain: w.hourly.precipitation_probability[j] ?? 0 };
    });
    const daily = w.daily.time.slice(1, 6).map((d, i) => ({
      date: d, hi: Math.round(w.daily.temperature_2m_max[i + 1]), lo: Math.round(w.daily.temperature_2m_min[i + 1]),
      kind: wmo(w.daily.weather_code[i + 1]).kind, rain: w.daily.precipitation_probability_max[i + 1] ?? 0,
    }));
    const base = {
      lat, lon, tz: w.timezone,
      temp: Math.round(c.temperature_2m), feels: Math.round(c.apparent_temperature), code: c.weather_code, isDay: c.is_day === 1,
      hi: Math.round(w.daily.temperature_2m_max[0]), lo: Math.round(w.daily.temperature_2m_min[0]),
      humidity: Math.round(c.relative_humidity_2m), wind: Math.round(c.wind_speed_10m), windDir: Math.round(c.wind_direction_10m),
      uv: Math.round((c.uv_index ?? w.daily.uv_index_max[0] ?? 0) * 10) / 10,
      rainChance: w.daily.precipitation_probability_max[0] ?? 0,
      sunrise: w.daily.sunrise[0], sunset: w.daily.sunset[0],
      aqi: a?.current?.us_aqi != null ? Math.round(a.current.us_aqi) : null,
      pm25: a?.current?.pm2_5 != null ? Math.round(a.current.pm2_5) : null,
      pm10: a?.current?.pm10 != null ? Math.round(a.current.pm10) : null,
      ...wmo(c.weather_code), hourly, daily,
    };
    return { ...base, tip: weatherTip(base) };
  });
  return v ? { ...v, place } : null;
}

export async function getWeather(): Promise<Weather | null> {
  const { lat, lon, place, source } = await visitorPlace();
  const w = await getWeatherAt(lat, lon, place);
  return w ? { ...w, source } : null;
}

export function aqiLabel(aqi: number) {
  if (aqi <= 50) return { label: "Good", color: "#9fd8b0" };
  if (aqi <= 100) return { label: "Moderate", color: "#e0c97a" };
  if (aqi <= 150) return { label: "Unhealthy for some", color: "#e0a458" };
  if (aqi <= 200) return { label: "Unhealthy", color: "#e8907c" };
  if (aqi <= 300) return { label: "Very unhealthy", color: "#d0839c" };
  return { label: "Hazardous", color: "#c25b5b" };
}

/* ---------------------------------------------------------------- markets */

export interface Quote { sym: string; name: string; price: number; change: number; pct: number; spark: number[]; unit: string }

const SYMBOLS: { sym: string; name: string; unit: string }[] = [
  { sym: "^NSEI", name: "Nifty 50", unit: "" },
  { sym: "^BSESN", name: "Sensex", unit: "" },
  { sym: "INR=X", name: "USD/INR", unit: "₹" },
  { sym: "GC=F", name: "Gold", unit: "$" },
  { sym: "BZ=F", name: "Brent", unit: "$" },
  { sym: "BTC-USD", name: "Bitcoin", unit: "$" },
];

async function yahoo(sym: string): Promise<Omit<Quote, "name" | "unit"> | null> {
  const d = await getJson<{
    chart: { result: { meta: { regularMarketPrice: number; chartPreviousClose?: number; previousClose?: number }; indicators: { quote: { close: (number | null)[] }[] } }[] };
  }>(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?range=1d&interval=15m`, { headers: { "user-agent": "Mozilla/5.0" } });
  const r = d.chart?.result?.[0];
  if (!r) return null;
  const price = r.meta.regularMarketPrice;
  const prev = r.meta.chartPreviousClose ?? r.meta.previousClose ?? price;
  const closes = (r.indicators.quote[0]?.close ?? []).filter((x): x is number => typeof x === "number");
  const step = Math.max(1, Math.floor(closes.length / 32));
  const spark = closes.filter((_, i) => i % step === 0);
  if (closes.length) spark.push(closes[closes.length - 1]);
  return { sym, price, change: price - prev, pct: prev ? ((price - prev) / prev) * 100 : 0, spark };
}

export async function getMarkets(): Promise<Quote[]> {
  const v = await cached<Quote[]>("markets:v1", 10 * 60e3, async () => {
    const rows = await Promise.all(SYMBOLS.map((s) => yahoo(s.sym).then((q) => (q ? { ...q, name: s.name, unit: s.unit } : null)).catch(() => null)));
    const ok = rows.filter((x): x is Quote => Boolean(x));
    return ok.length ? ok : null;
  });
  return v ?? [];
}

/* ---------------------------------------------------------------- sports */

export interface Match {
  id: string;
  sport: "cricket" | "football" | "basketball";
  league: string;
  state: "pre" | "in" | "post";
  status: string;
  date: string;
  teams: { name: string; short: string; score: string; logo: string | null; winner: boolean }[];
}

interface EspnHeader {
  sports: { leagues: { name: string; shortName?: string; events?: {
    id: string; date: string; status: string; summary?: string; fullStatus?: { type?: { description?: string; detail?: string } };
    competitors?: { displayName: string; abbreviation: string; score?: string; logo?: string; winner?: boolean }[];
  }[] }[] }[];
}
interface EspnBoard {
  leagues?: { abbreviation?: string; name: string }[];
  events: { id: string; date: string; status: { type: { state: "pre" | "in" | "post"; shortDetail: string } };
    competitions: { competitors: { score?: string; winner?: boolean; team: { displayName: string; abbreviation: string; logo?: string } }[] }[] }[];
}

const BIG_CRICKET = /india|england|australia|south africa|new zealand|pakistan|sri lanka|bangladesh|west indies|afghanistan|ipl|big bash|world cup|ranji|syed mushtaq|vijay hazare|test|odi/i;

async function cricket(): Promise<Match[]> {
  const d = await getJson<EspnHeader>("https://site.api.espn.com/apis/personalized/v2/scoreboard/header?sport=cricket");
  const out: Match[] = [];
  for (const l of d.sports?.[0]?.leagues ?? []) {
    for (const e of l.events ?? []) {
      const comps = e.competitors ?? [];
      if (comps.length < 2) continue;
      out.push({
        id: `c${e.id}`, sport: "cricket", league: l.shortName || l.name,
        state: (e.status as Match["state"]) || "pre",
        status: e.fullStatus?.type?.description || e.summary || "",
        date: e.date,
        teams: comps.map((c) => ({ name: c.displayName, short: c.abbreviation, score: c.score ?? "", logo: c.logo ?? null, winner: Boolean(c.winner) })),
      });
    }
  }
  // Prefer matches involving major teams/leagues
  return out.sort((a, b) => Number(BIG_CRICKET.test(b.league + b.teams.map((t) => t.name).join(" "))) - Number(BIG_CRICKET.test(a.league + a.teams.map((t) => t.name).join(" "))));
}

async function board(path: string, sport: Match["sport"], league: string): Promise<Match[]> {
  const d = await getJson<EspnBoard>(`https://site.api.espn.com/apis/site/v2/sports/${path}/scoreboard`);
  return (d.events ?? []).map((e) => ({
    id: `${path}:${e.id}`, sport, league,
    state: e.status.type.state,
    status: e.status.type.shortDetail,
    date: e.date,
    teams: (e.competitions[0]?.competitors ?? []).map((c) => ({ name: c.team.displayName, short: c.team.abbreviation, score: c.score ?? "", logo: c.team.logo ?? null, winner: Boolean(c.winner) })),
  }));
}

export async function getScores(): Promise<Match[]> {
  const v = await cached<Match[]>("scores:v1", 3 * 60e3, async () => {
    const parts = await Promise.all([
      cricket().catch(() => []),
      board("soccer/eng.1", "football", "Premier League").catch(() => []),
      board("soccer/uefa.champions", "football", "Champions League").catch(() => []),
      board("soccer/ind.1", "football", "ISL").catch(() => []),
      board("basketball/nba", "basketball", "NBA").catch(() => []),
    ]);
    const now = Date.now();
    const rank = (m: Match) => {
      const age = Math.abs(now - new Date(m.date).getTime()) / 3600e3;
      const base = m.state === "in" ? 0 : m.state === "post" ? 10 : 20;
      const sportBias = m.sport === "cricket" ? 0 : m.sport === "football" ? 2 : 4;
      return base + sportBias + Math.min(age, 72) / 8;
    };
    const all = parts.flat().filter((m) => {
      const age = (now - new Date(m.date).getTime()) / 3600e3;
      return m.state === "in" || (m.state === "post" && age < 36) || (m.state === "pre" && age > -48);
    });
    const list = all.sort((a, b) => rank(a) - rank(b)).slice(0, 12);
    return list.length ? list : null;
  });
  return v ?? [];
}

/* ---------------------------------------------------------------- today */

export interface OtdItem { year: number | null; text: string; title: string | null; extract: string | null; image: string | null; url: string | null }
export interface TodayInfo {
  dateLabel: string;
  weekday: string;
  observances: string[];
  onThisDay: { year: number; text: string }[];
  events: OtdItem[];
  births: OtdItem[];
  holidays: OtdItem[];
}

export function istNow() {
  const now = new Date();
  const ist = new Date(now.getTime() + (5.5 * 60 + now.getTimezoneOffset()) * 60e3);
  return ist;
}

type WikiPage = { title?: string; normalizedtitle?: string; extract?: string; thumbnail?: { source: string; width: number }; originalimage?: { source: string; width: number }; content_urls?: { desktop?: { page?: string } } };
type WikiEntry = { year?: number; text: string; pages?: WikiPage[] };

function toItem(e: WikiEntry): OtdItem {
  // The first page that has a picture is usually the subject; fall back to the first page for the blurb.
  const withImg = e.pages?.find((p) => p.thumbnail?.source);
  const p = withImg ?? e.pages?.[0];
  const thumb = withImg?.thumbnail?.source ?? null;
  return {
    year: e.year ?? null,
    text: e.text.split("\n")[0].trim(),
    title: p?.normalizedtitle ?? p?.title?.replace(/_/g, " ") ?? null,
    extract: p?.extract ? p.extract.slice(0, 420) : null,
    image: thumb,
    url: p?.content_urls?.desktop?.page ?? null,
  };
}

export async function getToday(): Promise<TodayInfo> {
  const d = istNow();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const dateLabel = d.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
  const weekday = d.toLocaleDateString("en-IN", { weekday: "long" });
  const otd = await cached<Omit<TodayInfo, "dateLabel" | "weekday">>(`otd2:${mm}${dd}`, 12 * 3600e3, async () => {
    const j = await getJson<{ holidays?: WikiEntry[]; selected?: WikiEntry[]; events?: WikiEntry[]; births?: WikiEntry[] }>(
      `https://api.wikimedia.org/feed/v1/wikipedia/en/onthisday/all/${mm}/${dd}`, { timeoutMs: 8000 });
    const holidaysAll = (j.holidays ?? []).filter((h) => !/^(Christian|Eastern Orthodox|Feast)/i.test(h.text));
    const observances = holidaysAll.map((h) => h.text.split("\n")[0].trim()).filter((t) => t.length < 70).slice(0, 4);
    const pool = [...(j.selected ?? []), ...(j.events ?? [])];
    const indian = pool.filter((e) => /India|Indian|Delhi|Mumbai|Bombay|Calcutta|Kolkata|Gandhi|Nehru/i.test(e.text));
    const pick = [...indian.slice(0, 1), ...(j.selected ?? [])].filter((e, i, a) => a.findIndex((x) => x.text === e.text) === i).slice(0, 3);
    const dedupe = (a: WikiEntry[]) => a.filter((e, i) => a.findIndex((x) => x.text === e.text) === i);
    // Prefer entries with pictures, keep India-related ones near the top.
    const score = (e: WikiEntry) => (e.pages?.some((p) => p.thumbnail) ? 0 : 2) + (/India|Indian/i.test(e.text) ? -1 : 0);
    const events = dedupe([...indian, ...pool]).sort((a, b) => score(a) - score(b)).slice(0, 18).map(toItem);
    const births = (j.births ?? []).filter((b) => b.pages?.some((p) => p.thumbnail)).sort((a, b) => Number(/India|Indian/i.test(b.text)) - Number(/India|Indian/i.test(a.text))).slice(0, 18).map(toItem);
    const holidays = holidaysAll.slice(0, 12).map(toItem);
    return { observances, onThisDay: pick.map((e) => ({ year: e.year ?? 0, text: e.text })), events, births, holidays };
  });
  return {
    dateLabel, weekday,
    observances: otd?.observances ?? [], onThisDay: otd?.onThisDay ?? [],
    events: otd?.events ?? [], births: otd?.births ?? [], holidays: otd?.holidays ?? [],
  };
}

/** The page only reads the cached line, so rendering never waits on the LLM. */
export async function getTodayLine(): Promise<string | null> {
  return guard(
    () => l1Cached("todayline:read", 5 * 60e3, async () => {
      await ensureSchema();
      const [r] = await sql<{ value: string }[]>`select value from kv_cache where key = 'todayline' and updated_at > now() - interval '6 hours'`;
      return r?.value ?? null;
    }, { cacheNull: true }),
    () => null,
  );
}

/** A single vivid sentence that captures the day, written from the top stories. Refreshed by ingest at most hourly. */
export async function refreshTodayLine(): Promise<void> {
  if (!hasLLM()) return;
  await cached<string>("todayline", 55 * 60e3, async () => {
    const [top, today] = await Promise.all([getFeed({ limit: 6 }), getToday().catch(() => null)]);
    if (!top.length) return null;
    const observances = today?.observances ?? [];
    const prompt = `You write the one-line front-page strap for Khabar, an Indian news site. In ONE sentence (max 28 words), capture what today is about, drawing on these top stories${observances.length ? " and observances" : ""}. Be vivid but strictly factual: no invented facts, no hype words like "shocking". Join 2-3 threads with commas or semicolons. Plain text only, no quotes.

Top stories:
${top.map((s) => `- ${s.headline}`).join("\n")}
${observances.length ? `\nObservances today: ${observances.slice(0, 2).join("; ")}` : ""}`;
    const t = (await generate(prompt, { temperature: 0.5, timeoutMs: 9000 })).trim().replace(/^["“]|["”]$/g, "");
    return t.length > 20 ? t : null;
  });
}

/** Weather words (condition and tip) in the reader's language; cached per phrase pair, never blocks. */
export async function localizeWeather(w: Weather, lang: string): Promise<Weather> {
  if (!lang || lang === "en") return w;
  const { translateTexts } = await import("./translate");
  const [label, tip] = await translateTexts([w.label, w.tip], lang, `wx:${w.label}|${w.tip}`, 30 * 24 * 3600e3, { wait: false }).catch(() => [w.label, w.tip]);
  return { ...w, label, tip };
}
