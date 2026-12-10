import { verification } from "@/lib/verify";

type Counts = { source_count: number; x_count: number; social_count: number; credibility: number };

const LEVEL_STYLE = {
  confirmed: "bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-950/50 dark:text-emerald-300",
  developing: "bg-amber-50 text-amber-800 ring-amber-600/20 dark:bg-amber-950/40 dark:text-amber-300",
  unverified: "bg-zinc-100 text-zinc-700 ring-zinc-500/20 dark:bg-zinc-800 dark:text-zinc-300",
};
const DOT = { confirmed: "bg-emerald-500", developing: "bg-amber-500", unverified: "bg-zinc-400" };

export function VerifyPill({ c, withDetail = false }: { c: Counts; withDetail?: boolean }) {
  const v = verification(c);
  return (
    <span title={v.detail} className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${LEVEL_STYLE[v.level]}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${DOT[v.level]} ${v.level === "developing" ? "animate-pulse" : ""}`} />
      {v.label}
      {withDetail && <span className="font-normal opacity-80">· {v.detail}</span>}
    </span>
  );
}

export function VerifyMeter({ c }: { c: Counts }) {
  const v = verification(c);
  const steps = ["unverified", "developing", "confirmed"] as const;
  const idx = steps.indexOf(v.level);
  return (
    <div className="rounded-2xl border border-line bg-card p-4">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-muted">Verification</span>
        <VerifyPill c={c} />
      </div>
      <div className="mt-3 grid grid-cols-3 gap-1.5">
        {steps.map((s, i) => (
          <div key={s} className={`h-1.5 rounded-full ${i <= idx ? DOT[v.level] : "bg-line"}`} />
        ))}
      </div>
      <div className="mt-1.5 grid grid-cols-3 text-[10px] text-muted">
        <span>Unverified</span><span className="text-center">Developing</span><span className="text-right">Confirmed</span>
      </div>
      <p className="mt-3 text-sm text-muted">{v.detail}</p>
    </div>
  );
}

/** Horizontal bar showing the mix of newsroom vs X vs community coverage. */
export function CoverageBar({ c, className = "" }: { c: Counts; className?: string }) {
  const outlets = c.source_count, x = c.x_count, comm = Math.max(0, c.social_count - c.x_count);
  const total = outlets + x + comm || 1;
  return (
    <div className={`flex h-1 w-full overflow-hidden rounded-full bg-line ${className}`} title={`${outlets} ${outlets === 1 ? "outlet" : "outlets"} · ${x} X ${x === 1 ? "post" : "posts"} · ${comm} community`}>
      <div className="bg-sky-500" style={{ width: `${(outlets / total) * 100}%` }} />
      <div className="bg-fg" style={{ width: `${(x / total) * 100}%` }} />
      <div className="bg-orange-400" style={{ width: `${(comm / total) * 100}%` }} />
    </div>
  );
}

export function Favicon({ domain, size = 16 }: { domain: string; size?: number }) {
  if (!domain) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={`https://www.google.com/s2/favicons?domain=${domain}&sz=64`} alt="" width={size} height={size} loading="lazy"
      className="rounded-full bg-white ring-2 ring-card" style={{ width: size, height: size }} />
  );
}

export function SourceStack({ sources, total }: { sources: { name: string; domain: string; kind: string }[]; total: number }) {
  const shown = sources.slice(0, 4);
  const first = sources.find((s) => s.kind === "rss" || s.kind === "gnews") ?? sources[0];
  return (
    <span className="inline-flex items-center gap-2 text-xs text-muted">
      <span className="flex -space-x-1.5">{shown.map((s) => <Favicon key={s.name} domain={s.domain} />)}</span>
      <span className="truncate">
        {first?.name}
        {total > 1 && <> +{total - 1} more</>}
      </span>
    </span>
  );
}

export function XBadge({ n }: { n: number }) {
  if (!n) return null;
  return (
    <span className="inline-flex items-center gap-1 text-[11px] text-muted" title={`${n} posts on X`}>
      <svg viewBox="0 0 24 24" className="h-3 w-3 fill-current"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" /></svg>
      {n}
    </span>
  );
}
