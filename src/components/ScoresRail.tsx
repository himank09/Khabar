"use client";
import type { Match } from "@/lib/today";
import { useT } from "./I18n";

function teamLine(t: Match["teams"][number], state: Match["state"]) {
  return (
    <div className={`flex items-center justify-between gap-3 ${state === "post" && !t.winner ? "opacity-60" : ""}`}>
      <span className="flex min-w-0 items-center gap-2">
        <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-white/10 font-mono text-[9px] font-semibold text-fg/80">{(t.short || t.name).slice(0, 3)}</span>
        <span className="truncate text-sm font-medium" title={t.name}>{t.name}</span>
      </span>
      <span className="shrink-0 font-mono text-xs tabular-nums text-fg/90">{t.score}</span>
    </div>
  );
}

export function ScoresRail({ matches }: { matches: Match[] }) {
  const t = useT();
  if (!matches.length) return null;
  const title = t("scores"), live = t("live"), final = t("final");
  const emoji = { cricket: "🏏", football: "⚽", basketball: "🏀" } as const;
  return (
    <section aria-labelledby="scores-h">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="scores-h" className="display text-3xl">{title} <em className="kw">{live}</em></h2>
        <span className="text-xs text-muted">Cricket, football, NBA</span>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {matches.slice(0, 9).map((m) => (
          <li key={m.id} className="glass rounded-2xl p-3.5">
            <div className="mb-2.5 flex items-center justify-between gap-2 text-[11px] text-muted">
              <span className="truncate"><span aria-hidden>{emoji[m.sport]} </span>{m.league}</span>
              {m.state === "in"
                ? <span className="flex shrink-0 items-center gap-1.5 font-semibold text-accent"><span className="live-dot" />LIVE</span>
                : <span className="shrink-0" suppressHydrationWarning>{m.state === "post" ? final : new Date(m.date).toLocaleString("en-IN", { weekday: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" })}</span>}
            </div>
            <div className="space-y-1.5">{m.teams.slice(0, 2).map((t) => <div key={t.name}>{teamLine(t, m.state)}</div>)}</div>
            {m.status && m.state !== "pre" && <p className="mt-2 truncate text-[11px] text-muted">{m.status}</p>}
          </li>
        ))}
      </ul>
    </section>
  );
}

