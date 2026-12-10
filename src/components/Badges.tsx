"use client";
import { verification } from "@/lib/verify";
import { useT } from "./I18n";

type Counts = { source_count: number; x_count: number; social_count: number; credibility: number; trust?: import("@/lib/trust/engine").TrustResult | null };

const LEVEL_STYLE = {
  confirmed: "bg-[var(--badge-bg)] text-[var(--t-ok)] ring-[var(--t-ok)]/35",
  developing: "bg-[var(--badge-bg)] text-[var(--t-dev)] ring-[var(--t-dev)]/40",
  unverified: "bg-[var(--badge-bg)] text-fg/80 ring-fg/20",
  false: "bg-[var(--badge-bg)] text-[var(--t-false)] ring-[var(--t-false)]/40",
};
const DOT = { confirmed: "bg-[var(--t-ok)]", developing: "bg-[var(--t-dev)]", unverified: "bg-fg/50", false: "bg-[var(--t-false)]" };

/** Translated label for a verification result (falls back to the English label). */
export function useVerifyLabel() {
  const t = useT();
  return (v: ReturnType<typeof verification>) => {
    const key = v.onlyOnX && v.label === "Only on X" ? "trust.onlyOnX" : v.trustLabel ? `trust.${v.trustLabel}` : v.label === "Single source" ? "trust.single" : `trust.${v.level === "confirmed" ? "verified" : v.level}`;
    const out = t(key);
    return out === key ? v.label : out;
  };
}

export function VerifyPill({ c, withDetail = false }: { c: Counts; withDetail?: boolean }) {
  const v = verification(c);
  const label = useVerifyLabel()(v);
  const t = useT();
  return (
    <span title={v.detail} aria-label={`${t("verification")}: ${label}${c.trust ? `, ${c.trust.score}/100` : ""}`}
      className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${LEVEL_STYLE[v.level]}`}>
      <span aria-hidden className={`h-1.5 w-1.5 rounded-full ${DOT[v.level]} ${v.level === "developing" ? "animate-pulse" : ""}`} />
      {label}
      {c.trust && <span aria-hidden className="font-mono tabular-nums opacity-70">· {c.trust.score}</span>}
      {withDetail && <span className="font-normal opacity-80">· {v.detail}</span>}
    </span>
  );
}

export function VerifyMeter({ c }: { c: Counts }) {
  const v = verification(c);
  const t = useT();
  const steps = ["unverified", "developing", "confirmed"] as const;
  const idx = v.level === "false" ? 0 : steps.indexOf(v.level);
  return (
    <div className="glass rounded-3xl p-5">
      <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] uppercase tracking-[.2em] text-muted">{t("verification")}</span>
        <VerifyPill c={c} />
      </div>
      <div className="mt-3 grid grid-cols-3 gap-1.5">
        {steps.map((s, i) => (
          <div key={s} className="h-2 overflow-hidden rounded-full bg-white/10">
            <div className={`h-full rounded-full ${DOT[v.level]}`} style={{ width: i <= idx ? "100%" : "0%", transition: `width .7s cubic-bezier(.2,.7,.2,1) ${i * 0.18}s`, }} />
          </div>
        ))}
      </div>
      <div className="mt-1.5 grid grid-cols-3 text-[10px] text-muted">
        <span>{t("trust.unverified")}</span><span className="text-center">{t("trust.developing")}</span><span className="text-right">{t("trust.verified")}</span>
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
      <div className="bg-accent" style={{ width: `${(outlets / total) * 100}%` }} />
      <div className="bg-white" style={{ width: `${(x / total) * 100}%` }} />
      <div className="bg-fg/40" style={{ width: `${(comm / total) * 100}%` }} />
    </div>
  );
}

export function Favicon({ domain, size = 16 }: { domain: string; size?: number }) {
  if (!domain) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={`https://www.google.com/s2/favicons?domain=${domain}&sz=64`} alt="" width={size} height={size} loading="lazy"
      className="rounded-full bg-white ring-2 ring-[var(--bg)]" style={{ width: size, height: size }} />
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

/** Semantic colour per level: muted green / amber / grey / red. */
// CSS variables, so each level gets a darker shade on paper and a lighter one in dark mode (see globals.css).
export const TRUST_HEX = { confirmed: "var(--t-ok)", developing: "var(--t-dev)", unverified: "var(--t-unv)", false: "var(--t-false)" } as const;

function TrustIcon({ level, className = "" }: { level: keyof typeof TRUST_HEX; className?: string }) {
  const p = { fill: "none", stroke: "currentColor", strokeWidth: 2.4, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={className}>
      {level === "confirmed" && <path {...p} d="M5 12.5l4.5 4.5L19 7.5" />}
      {level === "developing" && <><circle {...p} cx="12" cy="12" r="8" /><path {...p} d="M12 7.5V12l3 2" /></>}
      {level === "unverified" && <><path {...p} d="M9.2 9a3 3 0 1 1 4.3 2.7c-.9.5-1.5 1.1-1.5 2.1v.4" /><circle cx="12" cy="18" r="1.3" fill="currentColor" /></>}
      {level === "false" && <><path {...p} d="M12 3.5L2.8 19.5h18.4z" /><path {...p} d="M12 10v4" /><circle cx="12" cy="17" r="1.2" fill="currentColor" /></>}
    </svg>
  );
}

/** Ring gauge showing the trust score (0-100) with the level's icon in the middle. */
export function TrustRing({ c, size = 44, stroke = 4 }: { c: Counts; size?: number; stroke?: number }) {
  const v = verification(c);
  const score = c.trust ? c.trust.score : Math.round(v.score * 100);
  const r = (size - stroke) / 2, len = 2 * Math.PI * r;
  return (
    <span className="relative inline-grid shrink-0 place-items-center" style={{ width: size, height: size, color: TRUST_HEX[v.level] }}>
      <svg viewBox={`0 0 ${size} ${size}`} className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="currentColor" strokeOpacity=".22" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={len} strokeDashoffset={len * (1 - score / 100)} className="ring-draw" style={{ ["--len" as string]: len }} />
      </svg>
      <TrustIcon level={v.level} className="h-[42%] w-[42%]" />
    </span>
  );
}

/** The big, at-a-glance trust badge used on top of every story picture. */
export function TrustBadge({ c, size = "md" }: { c: Counts; size?: "sm" | "md" | "lg" }) {
  const v = verification(c);
  const label = useVerifyLabel()(v);
  const t = useT();
  const score = c.trust ? c.trust.score : Math.round(v.score * 100);
  const ring = size === "lg" ? 64 : size === "md" ? 40 : 30;
  return (
    <span role="img" aria-label={`${t("verification")}: ${label}, ${t("trustScore")} ${score}/100`}
      className={`trust-badge inline-flex items-center gap-2 rounded-full bg-[var(--badge-bg)] py-1 pl-1 pr-3.5 shadow-[0_4px_18px_rgba(0,0,0,.35)] ring-1 ring-inset ${size === "lg" ? "gap-3 pr-5" : ""}`}
      style={{ ["--tc" as string]: TRUST_HEX[v.level], color: TRUST_HEX[v.level], boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${TRUST_HEX[v.level]} 35%, transparent), 0 4px 18px rgba(0,0,0,.25)` }}>
      <TrustRing c={c} size={ring} stroke={size === "lg" ? 5 : 3.5} />
      <span className="flex flex-col leading-none">
        <span className={`font-semibold ${size === "lg" ? "text-lg" : size === "md" ? "text-[13px]" : "text-[11.5px]"}`}>{label}</span>
        <span className={`mt-1 font-mono tabular-nums text-fg/70 ${size === "lg" ? "text-sm" : "text-[10.5px]"}`}>{t("trustScoreShort")} {score}</span>
      </span>
    </span>
  );
}

/** Left-edge colour line for a card, by trust level. */
export function trustEdge(c: Counts): React.CSSProperties {
  return { ["--tc" as string]: TRUST_HEX[verification(c).level] };
}
