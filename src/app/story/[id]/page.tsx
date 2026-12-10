import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getRelated, getStory } from "@/lib/queries";
import { CoverageBar, Favicon, VerifyMeter, VerifyPill } from "@/components/Badges";
import { TrustPanel } from "@/components/TrustPanel";
import { sql } from "@/lib/db";
import { OutLink, Tracker } from "@/components/Tracker";
import { StoryBody } from "@/components/StoryBody";
import { StoryCard } from "@/components/StoryCard";
import { displayHeadline } from "@/components/Headline";
import { StoryHeadline } from "@/components/Translated";
import { serverT } from "@/lib/i18n-server";
import { Visual } from "@/components/Visual";
import { ThemeSync } from "@/components/ThemeSync";
import { themeVars } from "@/lib/theme";
import { timeAgo, truncate } from "@/lib/text";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const s = await getStory(Number(id)).catch(() => null);
  if (!s) return { title: "Story not found" };
  return { title: s.cluster.headline, description: s.cluster.summary?.tldr ?? s.cluster.snippet, openGraph: { images: s.cluster.image ? [s.cluster.image] : [] } };
}

const KIND_LABEL: Record<string, string> = { rss: "Outlet", gnews: "Outlet", x: "X", reddit: "Reddit", hn: "Hacker News", bluesky: "Bluesky" };

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="glass rounded-3xl p-5">
      <h2 className="font-mono text-[10px] uppercase tracking-[.2em] text-muted">{title}</h2>
      {children}
    </section>
  );
}

export default async function StoryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: raw } = await params;
  const id = Number(raw);
  if (!Number.isFinite(id)) notFound();
  const data = await getStory(id);
  if (!data) notFound();
  const { cluster: c, items } = data;
  const related = await getRelated(id, c.tags, c.category);
  const [trustExtra] = await sql<{ trust_llm: import("@/lib/trust/engine").LlmTrust | null; factcheck: import("@/lib/trust/engine").FactCheckHit[] | null }[]>`select trust_llm, factcheck from clusters where id = ${id}`;
  const outlets = items.filter((i) => i.source_kind === "rss" || i.source_kind === "gnews");
  const xPosts = items.filter((i) => i.source_kind === "x");
  const community = items.filter((i) => ["reddit", "hn", "bluesky"].includes(i.source_kind));
  const lead = outlets[0] ?? items[0];
  const { t } = await serverT();
  const shown = displayHeadline(c);

  return (
    <main id="main" tabIndex={-1} className="pb-24 outline-none" style={themeVars(c.category)}>
      <Tracker clusterId={c.id} category={c.category} tags={c.tags} />
      <ThemeSync cat={c.category} />

      {/* cinematic header */}
      <section className="relative isolate -mt-16 h-[62vh] min-h-[460px] overflow-hidden">
        <Visual src={c.image} id={c.id} category={c.category} word={c.emphasis} alt={c.headline} className="absolute inset-0" imgClassName="kenburns" eager />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0c0b0a] via-[#0c0b0a]/75 to-[#0c0b0a]/30" />
                <div className="relative z-10 mx-auto flex h-full max-w-[1280px] flex-col justify-end px-4 pb-10">
          <Link href="/" className="glass mb-6 inline-flex w-fit items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm text-fg/80 transition hover:text-fg"><span aria-hidden>←</span> {t("allStories")}</Link>
          <div className="rise flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded-full border border-fg/30 bg-black/30 px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-[.2em] text-fg/90 backdrop-blur">{t(`tab.${c.category}`)}</span>
            <VerifyPill c={c} />
            {c.location && <span className="text-fg/70">{c.location}</span>}
            <span className="text-fg/60" suppressHydrationWarning>· first seen {timeAgo(c.first_seen)} · updated {timeAgo(c.last_updated)}</span>
          </div>
          <h1 className="rise mt-4 max-w-5xl text-[36px] font-semibold leading-[1.03] tracking-tight md:text-[64px]" style={{ animationDelay: ".08s" }}>
            <StoryHeadline s={c} />
          </h1>
          <div className="rise mt-4 space-y-1 text-sm text-fg/60" style={{ animationDelay: ".16s" }}>
            {shown !== c.headline && <p>{t("plainHeadline")}: <span className="text-fg/85">{c.headline}</span></p>}
            {c.original_headline && c.original_headline !== c.headline && <p>{t("originalHeadline")}: <span className="italic">“{c.original_headline}”</span></p>}
          </div>
        </div>
      </section>

      <div className="mx-auto mt-8 grid max-w-[1280px] gap-10 px-4 lg:grid-cols-[1fr_340px]">
        <article className="min-w-0 space-y-8">
          <div className="flex flex-wrap items-center gap-3 text-sm text-muted">
            <span>{c.source_count} {c.source_count === 1 ? "outlet" : "outlets"} · {c.x_count} X {c.x_count === 1 ? "post" : "posts"} · {community.length} community</span>
            <CoverageBar c={c} className="h-1.5 max-w-[220px]" />
          </div>
          <StoryBody id={c.id} headline={c.headline} summary={c.summary} fallback={c.snippet || "Summary is being prepared. Read the original reports below."} />
          {c.summary && <p className="text-xs text-muted">{t("aiNote")}</p>}

          <section>
            <h2 className="display mb-4 text-3xl"><em className="kw">{t("timeline")}</em></h2>
            <ol className="relative space-y-2 pl-6">
              <span aria-hidden className="absolute bottom-2 left-[5px] top-2 w-px" style={{ background: "linear-gradient(var(--accent), transparent)" }} />
              {items.map((i) => (
                <li key={i.id} className="reveal relative">
                  <span aria-hidden className={`absolute -left-[23px] top-5 h-3 w-3 rounded-full ring-4 ring-[#0c0b0a] ${i.source_kind === "x" ? "bg-white" : i.source_kind === "rss" || i.source_kind === "gnews" ? "bg-accent" : "bg-fg/40"}`} />
                  <OutLink href={i.url} clusterId={c.id} source={i.source_name} kind={i.source_kind}
                    className="glass glow-card group block rounded-2xl p-4">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                      <Favicon domain={i.source_domain} size={16} />
                      <span className="font-medium text-fg">{i.source_name}</span>
                      <span>· {KIND_LABEL[i.source_kind]}</span>
                      <span>· {new Date(i.published_at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" })} IST</span>
                      <span aria-hidden className="ml-auto opacity-0 transition group-hover:opacity-100">↗</span>
                    </div>
                    <div className="mt-1.5 leading-snug transition group-hover:text-cink">{i.source_kind === "x" ? truncate(i.snippet, 280) : i.title}</div>
                  </OutLink>
                </li>
              ))}
            </ol>
          </section>
        </article>

        <aside aria-label={t("verification")} className="space-y-5 lg:sticky lg:top-20 lg:self-start">
          <VerifyMeter c={c} />
          <TrustPanel trust={c.trust} llm={trustExtra?.trust_llm} factcheck={trustExtra?.factcheck} />
          <Panel title={t("coverage")}>
            <CoverageBar c={c} className="mt-3 h-2" />
            <div className="mt-2.5 flex gap-4 text-xs text-muted">
              <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-accent" />Outlets {c.source_count}</span>
              <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-white" />X {c.x_count}</span>
              <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-fg/40" />Community {community.length}</span>
            </div>
            {lead && (
              <OutLink href={lead.url} clusterId={c.id} source={lead.source_name} kind={lead.source_kind}
                className="mt-4 flex items-center justify-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold text-[#0c0b0a] transition hover:scale-[1.02]"
                style={{ background: "var(--accent)" }}>
                {t("readAt")} {lead.source_name} <span aria-hidden>↗</span>
              </OutLink>
            )}
          </Panel>
          {xPosts.length > 0 && (
            <Panel title="On X">
              <div className="mt-3 space-y-2">
                {xPosts.slice(0, 5).map((x) => (
                  <OutLink key={x.id} href={x.url} clusterId={c.id} source={x.source_name} kind="x" className="block rounded-2xl border border-line bg-white/5 p-3 text-sm transition hover:border-white/25">
                    <div className="text-xs font-medium">{x.author}</div>
                    <p className="mt-1 leading-snug text-muted">{truncate(x.snippet, 200)}</p>
                  </OutLink>
                ))}
              </div>
            </Panel>
          )}
          {c.tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">{c.tags.map((t) => <Link key={t} href={`/?q=${encodeURIComponent(t)}`} className="glass rounded-full px-3 py-1 text-xs text-fg/75 transition hover:text-fg">#{t}</Link>)}</div>
          )}
          {related.length > 0 && (
            <Panel title={t("related")}>
              <div className="divide-y divide-line">{related.map((r, i) => <StoryCard key={r.id} s={r} variant="compact" pos={i} tab="related" />)}</div>
            </Panel>
          )}
          <Link href={`/ask?q=${encodeURIComponent(`Tell me more about: ${c.headline}`)}`} className="glass block rounded-3xl p-5 text-sm text-fg/75 transition hover:text-fg">
            <span className="display text-xl text-fg"><span aria-hidden>✦ </span><em className="kw">{t("askFollowUp")}</em></span>
            <span className="mt-1 block text-xs text-muted">Answers come only from verified, cited stories.</span>
          </Link>
        </aside>
      </div>
    </main>
  );
}
