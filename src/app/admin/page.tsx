import Link from "next/link";
import { redirect } from "next/navigation";
import { clearAdminCookie, isAdmin } from "@/lib/auth";
import { dashboard, type Range } from "@/lib/admin";
import { timeAgo } from "@/lib/text";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin", robots: { index: false } };

async function logout() {
  "use server";
  await clearAdminCookie();
  redirect("/admin/login");
}

const e2s = (e: Error) => (e.message || "connection failed").slice(0, 160);
const fmtDur = (s: number) => (s >= 60 ? `${Math.floor(s / 60)}m ${s % 60}s` : `${s}s`);

function Kpi({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <div className="rounded-2xl border border-line bg-card p-4">
      <div className="text-xs text-muted">{label}</div>
      <div className="mt-1 text-2xl font-semibold tabular-nums">{value}</div>
      {hint && <div className="mt-0.5 text-[11px] text-muted">{hint}</div>}
    </div>
  );
}

function Bars({ data, range }: { data: { t: Date; visitors: number; views: number; clicks: number }[]; range: Range }) {
  if (!data.length) return <div className="grid h-48 place-items-center text-sm text-muted">No traffic yet in this range.</div>;
  const max = Math.max(...data.map((d) => d.views), 1);
  return (
    <div>
      <div className="flex h-48 items-end gap-1">
        {data.map((d) => (
          <div key={String(d.t)} className="group relative flex h-full flex-1 flex-col justify-end">
            <div className="w-full rounded-t-[3px] bg-accent/25" style={{ height: `${(d.views / max) * 100}%` }}>
              <div className="w-full rounded-t-[3px] bg-accent" style={{ height: `${d.views ? (d.visitors / d.views) * 100 : 0}%`, marginTop: "auto" }} />
            </div>
            <div className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 hidden -translate-x-1/2 whitespace-nowrap rounded-lg bg-fg px-2 py-1 text-[11px] text-bg group-hover:block">
              {new Date(d.t).toLocaleString("en-IN", range === "24h" ? { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" } : { day: "numeric", month: "short", timeZone: "Asia/Kolkata" })} · {d.visitors} visitors · {d.views} views · {d.clicks} clicks
            </div>
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-4 text-[11px] text-muted"><span className="flex items-center gap-1"><i className="h-2 w-2 rounded-sm bg-accent" />Visitors</span><span className="flex items-center gap-1"><i className="h-2 w-2 rounded-sm bg-accent/25" />Page views</span></div>
    </div>
  );
}

function List({ title, rows, unit = "" }: { title: string; rows: { k: string; n: number }[]; unit?: string }) {
  const max = Math.max(...rows.map((r) => r.n), 1);
  return (
    <section className="rounded-2xl border border-line bg-card p-4">
      <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">{title}</h3>
      {!rows.length && <p className="mt-3 text-sm text-muted">No data yet.</p>}
      <ul className="mt-2 space-y-1">
        {rows.map((r) => (
          <li key={r.k} className="relative flex justify-between gap-2 overflow-hidden rounded-md px-2 py-1 text-sm">
            <span className="absolute inset-y-0 left-0 bg-accent-soft" style={{ width: `${(r.n / max) * 100}%` }} />
            <span className="relative truncate">{r.k}</span><span className="relative tabular-nums text-muted">{r.n}{unit}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default async function Admin({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  if (!(await isAdmin())) redirect("/admin/login");
  const sp = await searchParams;
  const range: Range = sp.range === "7d" || sp.range === "30d" ? sp.range : "24h";
  const d = await dashboard(range).catch((e: Error) => e);
  if (d instanceof Error) {
    return (
      <main className="mx-auto grid min-h-[60vh] max-w-xl place-items-center px-4 text-center">
        <div>
          <h1 className="font-serif text-3xl font-semibold">Analytics database offline</h1>
          <p className="mt-3 text-muted">The analytics store (Postgres) is not reachable right now, so the dashboard cannot load. The public site keeps working: it switches to a live feed built straight from publisher RSS until the database is back.</p>
          <p className="mt-2 font-mono text-xs text-muted">{e2s(d)}</p>
          <Link href="/" className="mt-4 inline-block rounded-full bg-fg px-4 py-2 text-sm text-bg">Open the site</Link>
        </div>
      </main>
    );
  }
  const k = d.kpi;
  const lastRun = d.runs[0];
  const lastOk = d.runs.find((r) => r.ok);
  const perSource = (lastOk?.stats?.per_source ?? {}) as Record<string, number>;

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-4 py-6">
      <header className="flex flex-wrap items-center gap-3">
        <Link href="/" className="flex items-baseline gap-1.5"><span className="font-serif text-2xl font-bold">Khabar</span><span className="h-2 w-2 rounded-full bg-accent" /></Link>
        <span className="rounded-full bg-line px-2.5 py-0.5 text-xs">Operator dashboard</span>
        <span className="flex items-center gap-1.5 text-sm text-muted"><span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />{k.live_now} live now</span>
        <nav className="ml-auto flex rounded-full border border-line bg-card p-0.5 text-sm">
          {(["24h", "7d", "30d"] as Range[]).map((r) => <Link key={r} href={`/admin?range=${r}`} className={`rounded-full px-3 py-1 ${r === range ? "bg-fg text-bg" : "text-muted"}`}>{r}</Link>)}
        </nav>
        <form action={logout}><button className="text-sm text-muted hover:text-fg">Sign out</button></form>
      </header>

      <section className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-6">
        <Kpi label="Unique visitors" value={k.visitors} hint={`${k.returning} returning · ${k.visitors - k.returning} new`} />
        <Kpi label="Sessions" value={k.sessions} hint={`${k.pageviews} page views`} />
        <Kpi label="Avg. session time" value={fmtDur(k.avg_session_sec)} />
        <Kpi label="Avg. time on a story" value={fmtDur(k.avg_story_dwell_sec)} hint={`avg scroll depth ${k.avg_scroll_pct}%`} />
        <Kpi label="Story opens" value={k.story_opens} hint={`${k.pageviews ? Math.round((100 * k.story_opens) / k.pageviews) : 0}% feed click-through`} />
        <Kpi label="Clicks to sources" value={k.source_clicks} hint={`${k.story_views ? Math.round((100 * k.source_clicks) / k.story_views) : 0}% of story views`} />
        <Kpi label="Bounce rate" value={`${k.bounce_pct}%`} hint="1 page, no story opened" />
        <Kpi label="Ask questions" value={k.asks} />
        <Kpi label="Searches" value={k.searches} />
        <Kpi label="Stories (24h)" value={d.content.stories_24h} hint={`${d.content.merged_24h} merged from ≥2 reports`} />
        <Kpi label="Items ingested (24h)" value={d.content.items_24h} hint={`${d.content.x_items_24h} from X`} />
        <Kpi label="Ingest runs (24h)" value={`${d.content.ok_runs_24h}/${d.content.runs_24h}`} hint={lastRun ? `last ${timeAgo(lastRun.started_at)} · ${d.content.llm_calls_24h} LLM calls` : "never"} />
      </section>

      <section className="rounded-2xl border border-line bg-card p-5">
        <h3 className="mb-4 text-xs font-semibold uppercase tracking-wider text-muted">Traffic</h3>
        <Bars data={d.series} range={range} />
      </section>

      <section className="rounded-2xl border border-line bg-card p-4">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">What readers clicked</h3>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-muted"><tr><th className="py-2 font-medium">Story</th><th className="font-medium">Category</th><th className="text-right font-medium">Readers</th><th className="text-right font-medium">Views</th><th className="text-right font-medium">Avg. time</th><th className="text-right font-medium">Source clicks</th></tr></thead>
            <tbody className="divide-y divide-line">
              {d.topStories.map((s) => (
                <tr key={s.id}><td className="max-w-md truncate py-2 pr-3"><Link href={`/story/${s.id}`} className="hover:text-accent">{s.headline}</Link></td><td className="text-muted">{s.category}</td><td className="text-right tabular-nums">{s.readers}</td><td className="text-right tabular-nums">{s.views}</td><td className="text-right tabular-nums">{fmtDur(s.avg_dwell)}</td><td className="text-right tabular-nums">{s.clicks}</td></tr>
              ))}
              {!d.topStories.length && <tr><td colSpan={6} className="py-4 text-muted">No story reads yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <List title="Outbound clicks by source" rows={d.sources} />
        <List title="Story views by category" rows={d.categories} />
        <List title="Tabs opened" rows={d.tabs} />
        <List title="Reader feedback" rows={d.feedback} />
        <List title="Countries" rows={d.countries} />
        <List title="Cities" rows={d.cities} />
        <List title="Devices" rows={d.devices} />
        <List title="Referrers" rows={d.referrers} />
        <List title="Top searches" rows={d.searches} />
        <section className="rounded-2xl border border-line bg-card p-4 md:col-span-1 xl:col-span-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">Recent Ask questions</h3>
          <ul className="mt-2 space-y-1.5 text-sm">{d.asks.map((a) => <li key={a.k} className="flex justify-between gap-3"><span className="truncate">{a.k}</span><span className="shrink-0 text-xs text-muted">{timeAgo(a.ts)}</span></li>)}{!d.asks.length && <li className="text-muted">None yet.</li>}</ul>
        </section>
      </div>

      <section className="grid gap-3 lg:grid-cols-3">
        <div className="rounded-2xl border border-line bg-card p-4 lg:col-span-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">Ingestion runs</h3>
          <div className="mt-2 overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="text-left text-muted"><tr><th className="py-1.5 font-medium">Started</th><th className="font-medium">Trigger</th><th className="font-medium">Status</th><th className="text-right font-medium">Fetched</th><th className="text-right font-medium">New</th><th className="text-right font-medium">New stories</th><th className="text-right font-medium">Summarised</th><th className="text-right font-medium">Time</th></tr></thead>
              <tbody className="divide-y divide-line">
                {d.runs.map((r) => (
                  <tr key={r.id} title={(r.errors ?? []).join("\n")}>
                    <td className="py-1.5">{new Date(r.started_at).toLocaleString("en-IN", { hour: "2-digit", minute: "2-digit", day: "numeric", month: "short", timeZone: "Asia/Kolkata" })}</td>
                    <td>{r.trigger}</td>
                    <td>{r.ok === null ? <span className="text-amber-500">running</span> : r.ok ? <span className="text-emerald-500">ok{r.errors?.length ? ` · ${r.errors.length} warnings` : ""}</span> : <span className="text-red-500">failed</span>}</td>
                    <td className="text-right tabular-nums">{String(r.stats?.fetched ?? "–")}</td><td className="text-right tabular-nums">{String(r.stats?.new_items ?? "–")}</td>
                    <td className="text-right tabular-nums">{String(r.stats?.clusters_created ?? "–")}</td><td className="text-right tabular-nums">{String(r.stats?.summarized ?? "–")}</td>
                    <td className="text-right tabular-nums">{r.stats?.total_ms ? `${Math.round(Number(r.stats.total_ms) / 1000)}s` : "–"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {lastRun?.errors?.length ? <details className="mt-3 text-xs text-muted"><summary className="cursor-pointer">Warnings from the last run ({lastRun.errors.length})</summary><ul className="mt-2 space-y-0.5 font-mono">{lastRun.errors.map((e, i) => <li key={i}>{e}</li>)}</ul></details> : null}
        </div>
        <List title="Items per source (last run)" rows={Object.entries(perSource).map(([k, n]) => ({ k, n })).sort((a, b) => b.n - a.n)} />
      </section>
    </main>
  );
}
