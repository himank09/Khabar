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
import { Headline, displayHeadline } from "@/components/Headline";
import { Visual } from "@/components/Visual";
import { ThemeSync } from "@/components/ThemeSync";
import { theme, themeVars } from "@/lib/theme";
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
    <div className="glass rounded-3xl p-5">
      <span className="font-mono text-[10px] uppercase tracking-[.2em] text-muted">{title}</span>
      {children}
    </div>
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
  const th = theme(c.category);
  const shown = displayHeadline(c);

  return (
    <main className="pb-24" style={themeVars(c.category)}>
      <Tracker clusterId={c.id} category={c.category} tags={c.tags} />
      <ThemeSync cat={c.category} />

      {/* cinematic header */}
      <section className="relative isolate -mt-16 h-[62vh] min-h-[460px] overflow-hidden">
        <Visual src={c.image} id={c.id} category={c.category} word={c.emphasis} className="absolute inset-0" imgClassName="kenburns" eager />
        <div className="absolute inset-0 bg-gradient-to-t from-[#07060c] via-[#07060c]/75 to-[#07060c]/30" />
        <div className="absolute inset-0" style={{ background: `radial-gradient(70% 60% at 15% 100%, ${th.a}40, transparent 70%)` }} />
        <div className="relative z-10 mx-auto flex h-full max-w-7xl flex-col justify-end px-4 pb-10">
          <Link href="/" className="glass mb-6 inline-flex w-fit items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm text-fg/80 transition hover:text-fg">← All stories</Link>
          <div className="rise flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded-full px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-[.2em] text-[#07060c]" style={{ background: `linear-gradient(100deg, ${th.a}, ${th.b})` }}>{c.category}</span>
            <VerifyPill c={c} />
            {c.location && <span className="text-fg/70">{c.location}</span>}
            <span className="text-fg/60" suppressHydrationWarning>· first seen {timeAgo(c.first_seen)} · updated {timeAgo(c.last_updated)}</span>
          </div>
          <h1 className="rise mt-4 max-w-5xl text-[36px] font-semibold leading-[1.03] tracking-tight md:text-[64px]" style={{ animationDelay: ".08s" }}>
            <Headline text={shown} emphasis={c.emphasis} />
          </h1>
          <div className="rise mt-4 space-y-1 text-sm text-fg/60" style={{ animationDelay: ".16s" }}>
            {shown !== c.headline && <p>Plain headline: <span className="text-fg/85">{c.headline}</span></p>}
            {c.original_headline && c.original_headline !== c.headline && <p>Original headline: <span className="italic">“{c.original_headline}”</span></p>}
          </div>
        </div>
      </section>

      <div className="mx-auto mt-8 grid max-w-7xl gap-10 px-4 lg:grid-cols-[1fr_340px]">
        <article className="min-w-0 space-y-8">
          <div className="flex flex-wrap items-center gap-3 text-sm text-muted">
            <span>{c.source_count} {c.source_count === 1 ? "outlet" : "outlets"} · {c.x_count} X {c.x_count === 1 ? "post" : "posts"} · {community.length} community</span>
            <CoverageBar c={c} className="h-1.5 max-w-[220px]" />
          </div>
          <StoryBody id={c.id} summary={c.summary} fallback={c.snippet || "Summary is being prepared. Read the original reports below."} />
          {c.summary && <p className="text-xs text-muted">Summary written by AI from the {items.length} reports below. Check the sources for anything important.</p>}

          <section>
            <h2 className="display mb-4 text-3xl">Timeline of <em className="kw">coverage</em></h2>
            <ol className="relative space-y-2 pl-6">
              <span className="absolute bottom-2 left-[5px] top-2 w-px" style={{ background: `linear-gradient(${th.a}, ${th.b}, transparent)` }} />
              {items.map((i) => (
                <li key={i.id} className="reveal relative">
                  <span className={`absolute -left-[23px] top-5 h-3 w-3 rounded-full ring-4 ring-[#07060c] ${i.source_kind === "x" ? "bg-white" : i.source_kind === "rss" || i.source_kind === "gnews" ? "bg-sky-400" : "bg-orange-400"}`} />
                  <OutLink href={i.url} clusterId={c.id} source={i.source_name} kind={i.source_kind}
                    className="glass glow-card group block rounded-2xl p-4">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                      <Favicon domain={i.source_domain} size={16} />
                      <span className="font-medium text-fg">{i.source_name}</span>
                      <span>· {KIND_LABEL[i.source_kind]}</span>
                      <span>· {new Date(i.published_at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" })} IST</span>
                      <span className="ml-auto opacity-0 transition group-hover:opacity-100">↗</span>
                    </div>
                    <div className="mt-1.5 leading-snug transition group-hover:text-cink">{i.source_kind === "x" ? truncate(i.snippet, 280) : i.title}</div>
                  </OutLink>
                </li>
              ))}
            </ol>
          </section>
        </article>

        <aside className="space-y-5 lg:sticky lg:top-20 lg:self-start">
          <VerifyMeter c={c} />
          <TrustPanel trust={c.trust} llm={trustExtra?.trust_llm} factcheck={trustExtra?.factcheck} />
          <Panel title="Coverage">
            <CoverageBar c={c} className="mt-3 h-2" />
            <div className="mt-2.5 flex gap-4 text-xs text-muted">
              <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-sky-400" />Outlets {c.source_count}</span>
              <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-white" />X {c.x_count}</span>
              <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-orange-400" />Community {community.length}</span>
            </div>
            {lead && (
              <OutLink href={lead.url} clusterId={c.id} source={lead.source_name} kind={lead.source_kind}
                className="mt-4 flex items-center justify-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold text-[#07060c] transition hover:scale-[1.02]"
                style={{ background: `linear-gradient(100deg, ${th.a}, ${th.b})` }}>
                Read at {lead.source_name} ↗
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
            <Panel title="Related">
              <div className="divide-y divide-line">{related.map((r, i) => <StoryCard key={r.id} s={r} variant="compact" pos={i} tab="related" />)}</div>
            </Panel>
          )}
          <Link href={`/ask?q=${encodeURIComponent(`Tell me more about: ${c.headline}`)}`} className="glass block rounded-3xl p-5 text-sm text-fg/75 transition hover:text-fg">
            <span className="display text-xl text-fg">✦ Ask a <em className="kw">follow-up</em></span>
            <span className="mt-1 block text-xs text-muted">Answers come only from verified, cited stories.</span>
          </Link>
        </aside>
      </div>
    </main>
  );
}
