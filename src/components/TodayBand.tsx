import { aqiLabel, getMarkets, getScores, getToday, getTodayLine, getWeather, type Match, type Quote, type WeatherKind } from "@/lib/today";

/* ------------------------------------------------------------ small pieces */

export function WeatherIcon({ kind, isDay, className = "h-12 w-12" }: { kind: WeatherKind; isDay: boolean; className?: string }) {
  const sun = isDay ? "#ffcb00" : "#c4b5fd";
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
          <path d="M20 46h26a9 9 0 0 0 0-18 13 13 0 0 0-25 3 7.5 7.5 0 0 0-1 15z" fill={kind === "storm" ? "#6b7280" : "#e5e7eb"} fillOpacity={kind === "partly" ? 0.92 : 1} />
        </g>
      )}
      {kind === "rain" && [24, 32, 40].map((x, i) => <rect key={x} className="wx-drop" style={{ animationDelay: `${i * 0.3}s` }} x={x} y="50" width="2" height="7" rx="1" fill="#60a5fa" />)}
      {kind === "storm" && <path d="M33 47l-5 9h5l-3 7 8-11h-5l3-5z" fill="#ffcb00" />}
      {kind === "snow" && [24, 32, 40].map((x, i) => <circle key={x} className="wx-drop" style={{ animationDelay: `${i * 0.3}s` }} cx={x} cy="53" r="2" fill="#fff" />)}
      {kind === "fog" && [48, 54].map((y) => <rect key={y} x="14" y={y} width="36" height="2.5" rx="1.2" fill="#d1d5db" opacity=".7" />)}
    </svg>
  );
}

export function Sparkline({ data, up, className = "h-8 w-20" }: { data: number[]; up: boolean; className?: string }) {
  if (data.length < 2) return null;
  const min = Math.min(...data), max = Math.max(...data), span = max - min || 1;
  const pts = data.map((v, i) => `${(i / (data.length - 1)) * 100},${30 - ((v - min) / span) * 28 - 1}`);
  const color = up ? "#4ade80" : "#f87171";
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
        <span className={`font-mono text-xs tabular-nums ${up ? "text-emerald-400" : "text-rose-400"}`}>{up ? "▲" : "▼"} {Math.abs(q.pct).toFixed(2)}%</span>
        <Sparkline data={q.spark} up={up} className="h-5 w-12" />
      </span>
    );
  });
  return (
    <div className="marquee glass overflow-hidden rounded-full py-2" aria-label="Markets">
      <div className="marquee-track">{row}{row.map((r) => <span key={`${r.key}-2`} className="contents">{r}</span>)}</div>
    </div>
  );
}

function teamLine(t: Match["teams"][number], state: Match["state"]) {
  return (
    <div className={`flex items-center justify-between gap-3 ${state === "post" && !t.winner ? "opacity-60" : ""}`}>
      <span className="flex min-w-0 items-center gap-2">
        {t.logo
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={t.logo} alt="" width={18} height={18} loading="lazy" className="h-[18px] w-[18px] shrink-0 object-contain" />
          : <span className="h-[18px] w-[18px] shrink-0 rounded-full bg-line" />}
        <span className="truncate text-sm font-medium">{t.short || t.name}</span>
      </span>
      <span className="shrink-0 font-mono text-xs tabular-nums text-fg/90">{t.score}</span>
    </div>
  );
}

export function ScoresRail({ matches }: { matches: Match[] }) {
  if (!matches.length) return null;
  const emoji = { cricket: "🏏", football: "⚽", basketball: "🏀" } as const;
  return (
    <section aria-label="Live scores" style={{ "--c-a": "#e11d48", "--c-b": "#c6ff3d" } as React.CSSProperties}>
      <div className="mb-3 flex items-baseline justify-between">
        <h2 className="display text-2xl">Scores <em className="kw">live</em></h2>
        <span className="text-xs text-muted">Cricket, football and NBA · updates every few minutes</span>
      </div>
      <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2">
        {matches.map((m) => (
          <div key={m.id} className="glass glow-card w-[250px] shrink-0 snap-start rounded-2xl p-3.5">
            <div className="mb-2.5 flex items-center justify-between gap-2 text-[11px] text-muted">
              <span className="truncate">{emoji[m.sport]} {m.league}</span>
              {m.state === "in"
                ? <span className="flex shrink-0 items-center gap-1.5 font-semibold text-rose-400"><span className="live-dot" />LIVE</span>
                : <span className="shrink-0">{m.state === "post" ? "Final" : new Date(m.date).toLocaleString("en-IN", { weekday: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" })}</span>}
            </div>
            <div className="space-y-1.5">{m.teams.slice(0, 2).map((t) => <div key={t.name}>{teamLine(t, m.state)}</div>)}</div>
            {m.status && m.state !== "pre" && <p className="mt-2 truncate text-[11px] text-muted">{m.status}</p>}
          </div>
        ))}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------ the band */

export async function TodayBand({ headlines }: { headlines: string[] }) {
  const [today, weather, quotes] = await Promise.all([
    getToday().catch(() => null),
    getWeather().catch(() => null),
    getMarkets().catch(() => [] as Quote[]),
  ]);
  const line = await getTodayLine(headlines, today?.observances ?? []).catch(() => null);
  const aqi = weather?.aqi != null ? aqiLabel(weather.aqi) : null;

  return (
    <section className="rise space-y-4" aria-label="Today">
      <div className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        <div className="glass relative overflow-hidden rounded-3xl p-6 md:p-8">
          <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full opacity-40 blur-3xl" style={{ background: "var(--c-a)" }} />
          <p className="font-mono text-[11px] uppercase tracking-[.25em] text-muted">{today?.weekday} · {today?.dateLabel}</p>
          <h1 className="display mt-3 text-4xl leading-[1.05] md:text-6xl">
            Today, <em className="kw">in one line.</em>
          </h1>
          <p className="mt-4 max-w-2xl text-lg leading-relaxed text-fg/85 md:text-xl">
            {line || "Every story below is one event, merged from every outlet and X post that covered it, ranked by how much it matters, not by clicks."}
          </p>
          {(today?.observances.length || today?.onThisDay.length) ? (
            <div className="mt-5 flex flex-wrap gap-2">
              {today?.observances.slice(0, 2).map((o) => (
                <span key={o} className="rounded-full border border-line bg-white/5 px-3 py-1 text-xs text-fg/80">✦ {o}</span>
              ))}
              {today?.onThisDay.slice(0, 2).map((e) => (
                <span key={e.text} className="max-w-full truncate rounded-full border border-line bg-white/5 px-3 py-1 text-xs text-muted" title={e.text}>
                  <b className="font-mono text-fg/80">{e.year}</b> · {e.text}
                </span>
              ))}
            </div>
          ) : null}
        </div>

        {weather && (
          <div className="glass relative overflow-hidden rounded-3xl p-6">
            <div className="pointer-events-none absolute -bottom-20 -left-10 h-48 w-48 rounded-full bg-sky-500/30 blur-3xl" />
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs uppercase tracking-wider text-muted">Weather · {weather.place}</p>
                <p className="mt-2 font-mono text-6xl font-light tabular-nums tracking-tight">{weather.temp}°</p>
                <p className="mt-1 text-sm text-fg/80">{weather.label} · feels {weather.feels}°</p>
              </div>
              <WeatherIcon kind={weather.kind} isDay={weather.isDay} className="h-20 w-20" />
            </div>
            <div className="mt-5 grid grid-cols-3 gap-2 text-center text-xs">
              <div className="rounded-xl bg-white/5 p-2"><div className="text-muted">High / Low</div><div className="mt-0.5 font-mono text-sm">{weather.hi}° / {weather.lo}°</div></div>
              <div className="rounded-xl bg-white/5 p-2"><div className="text-muted">Humidity</div><div className="mt-0.5 font-mono text-sm">{weather.humidity}%</div></div>
              {aqi ? (
                <div className="rounded-xl bg-white/5 p-2" title={`US AQI ${weather.aqi}: ${aqi.label}`}>
                  <div className="text-muted">AQI</div>
                  <div className="mt-0.5 font-mono text-sm" style={{ color: aqi.color }}>{weather.aqi}</div>
                </div>
              ) : (
                <div className="rounded-xl bg-white/5 p-2"><div className="text-muted">Wind</div><div className="mt-0.5 font-mono text-sm">{weather.wind} km/h</div></div>
              )}
            </div>
            {aqi && <p className="mt-2 text-center text-[11px]" style={{ color: aqi.color }}>Air quality: {aqi.label}</p>}
          </div>
        )}
      </div>
      <Ticker quotes={quotes} />
    </section>
  );
}

export async function Scores() {
  const matches = await getScores().catch(() => []);
  return <ScoresRail matches={matches} />;
}

export function TodaySkeleton() {
  return (
    <div className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
      <div className="skeleton h-64 rounded-3xl" />
      <div className="skeleton h-64 rounded-3xl" />
    </div>
  );
}
