import { getMarkets, getScores, getToday, getTodayLine, getWeather, type Quote } from "@/lib/today";
import { ScoresRail } from "./ScoresRail";
import { translateTexts } from "@/lib/translate";
import type { OtdItem } from "@/lib/today";
import { WeatherCard } from "./WeatherCard";
import { TodaySpecial } from "./TodaySpecial";

/* ------------------------------------------------------------ small pieces */

export function Sparkline({ data, up, className = "h-8 w-20" }: { data: number[]; up: boolean; className?: string }) {
  if (data.length < 2) return null;
  const min = Math.min(...data), max = Math.max(...data), span = max - min || 1;
  const pts = data.map((v, i) => `${(i / (data.length - 1)) * 100},${30 - ((v - min) / span) * 28 - 1}`);
  const color = up ? "#9fd8b0" : "#e8907c";
  const id = `sp${Math.round(data[0] * 1000) % 100000}${data.length}`;
  return (
    <svg viewBox="0 0 100 30" preserveAspectRatio="none" className={className} aria-hidden>
      <defs><linearGradient id={id} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={color} stopOpacity=".35" /><stop offset="1" stopColor={color} stopOpacity="0" /></linearGradient></defs>
      <polygon points={`0,30 ${pts.join(" ")} 100,30`} fill={`url(#${id})`} />
      <polyline points={pts.join(" ")} fill="none" stroke={color} strokeWidth="1.6" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
  );
}

function fmt(q: Quote) {
  const digits = q.price < 200 ? 2 : 0;
  return `${q.unit}${q.price.toLocaleString("en-IN", { maximumFractionDigits: digits, minimumFractionDigits: digits })}`;
}

export function Ticker({ quotes }: { quotes: Quote[] }) {
  if (!quotes.length) return null;
  const row = quotes.map((q) => {
    const up = q.change >= 0;
    return (
      <span key={q.sym} className="flex shrink-0 items-center gap-2.5 px-5">
        <span className="text-xs font-medium uppercase tracking-wider text-muted">{q.name}</span>
        <span className="font-mono text-sm tabular-nums">{fmt(q)}</span>
        <span className={`font-mono text-xs tabular-nums ${up ? "text-[#9fd8b0]" : "text-[#e8907c]"}`}>{up ? "▲" : "▼"} {Math.abs(q.pct).toFixed(2)}%</span>
        <Sparkline data={q.spark} up={up} className="h-5 w-12" />
      </span>
    );
  });
  return (
    <div className="marquee glass overflow-hidden rounded-full py-2" role="region" aria-label="Markets">
      <div className="marquee-track">{row}{row.map((r) => <span key={`${r.key}-2`} className="contents">{r}</span>)}</div>
    </div>
  );
}

/* ------------------------------------------------------------ the band */

export async function TodayBand({ lang = "en" }: { lang?: string }) {
  const [today, weather, quotes, line0] = await Promise.all([
    getToday().catch(() => null),
    getWeather().catch(() => null),
    getMarkets().catch(() => [] as Quote[]),
    getTodayLine().catch(() => null),
  ]);
  // In other languages, the day's line and the "on this day" entries are translated once a day and cached.
  let line = line0;
  if (today && lang !== "en") {
    const lists = [today.events, today.births, today.holidays];
    const texts = [line0 ?? "", ...lists.flat().map((x) => x.text)];
    const tr = await translateTexts(texts, lang, `today:${today.dateLabel}:${(line0 ?? "").length}`, 24 * 3600e3, { wait: false });
    line = line0 ? tr[0] : null;
    let k = 1;
    const map = (l: OtdItem[]) => l.map((x) => ({ ...x, text: tr[k++] ?? x.text }));
    today.events = map(today.events); today.births = map(today.births); today.holidays = map(today.holidays);
  }
  return (
    <div className="rise space-y-5">
      <TodaySpecial line={line} weekday={today?.weekday ?? ""} dateLabel={today?.dateLabel ?? ""}
        events={today?.events ?? []} births={today?.births ?? []} holidays={today?.holidays ?? []} />
      <Ticker quotes={quotes} />
      <WeatherCard initial={weather} />
    </div>
  );
}

export async function Scores() {
  const matches = await getScores().catch(() => []);
  return <ScoresRail matches={matches} />;
}

export function TodaySkeleton() {
  return (
    <div className="space-y-5">
      <div className="skeleton h-80 rounded-3xl" />
      <div className="skeleton h-10 rounded-full" />
      <div className="skeleton h-96 rounded-3xl" />
    </div>
  );
}
