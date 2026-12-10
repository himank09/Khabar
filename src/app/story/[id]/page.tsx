import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getRelated, getStory } from "@/lib/queries";
import { CoverageBar, Favicon, VerifyMeter, VerifyPill } from "@/components/Badges";
import { OutLink, Tracker } from "@/components/Tracker";
import { StoryBody } from "@/components/StoryBody";
import { StoryCard } from "@/components/StoryCard";
import { timeAgo, truncate } from "@/lib/text";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const s = await getStory(Number(id)).catch(() => null);
  if (!s) return { title: "Story not found" };
  return { title: s.cluster.headline, description: s.cluster.summary?.tldr ?? s.cluster.snippet, openGraph: { images: s.cluster.image ? [s.cluster.image] : [] } };
}

const KIND_LABEL: Record<string, string> = { rss: "Outlet", gnews: "Outlet", x: "X", reddit: "Reddit", hn: "Hacker News", bluesky: "Bluesky" };

export default async function StoryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: raw } = await params;
  const id = Number(raw);
  if (!Number.isFinite(id)) notFound();
  const data = await getStory(id);
  if (!data) notFound();
  const { cluster: c, items } = data;
  const related = await getRelated(id, c.tags, c.category);
  const outlets = items.filter((i) => i.source_kind === "rss" || i.source_kind === "gnews");
  const xPosts = items.filter((i) => i.source_kind === "x");
  const community = items.filter((i) => ["reddit", "hn", "bluesky"].includes(i.source_kind));
  const lead = outlets[0] ?? items[0];

  return (
    <main className="mx-auto max-w-6xl px-4 pb-24 pt-6">
      <Tracker clusterId={c.id} category={c.category} tags={c.tags} />
      <Link href="/" className="text-sm text-muted transition hover:text-fg">← All stories</Link>
      <div className="mt-4 grid gap-10 lg:grid-cols-[1fr_320px]">
        <article className="rise min-w-0 space-y-6">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-semibold uppercase tracking-wider text-accent">{c.category}</span>
              {c.location && <span className="text-muted">· {c.location}</span>}
              <span className="text-muted">· first seen {timeAgo(c.first_seen)} · updated {timeAgo(c.last_updated)}</span>
            </div>
            <h1 className="font-serif text-3xl font-semibold leading-tight md:text-[40px]">{c.headline}</h1>
            {c.original_headline && c.original_headline !== c.headline && (
              <p className="text-sm text-muted">Original headline: <span className="italic">“{c.original_headline}”</span></p>
            )}
            <div className="flex flex-wrap items-center gap-3"><VerifyPill c={c} /><span className="text-sm text-muted">{c.source_count} {c.source_count === 1 ? "outlet" : "outlets"} · {c.x_count} X {c.x_count === 1 ? "post" : "posts"} · {community.length} community</span></div>
          </div>
          {c.image && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={c.image} alt="" referrerPolicy="no-referrer" className="aspect-[16/9] w-full rounded-3xl object-cover" />
          )}
          <StoryBody id={c.id} summary={c.summary} fallback={c.snippet || "Summary is being prepared. Read the original reports below."} />
          {c.summary && <p className="text-xs text-muted">Summary written by AI from the {items.length} reports below. Check the sources for anything important.</p>}

          <section>
            <h2 className="mb-3 text-lg font-semibold">Timeline of coverage</h2>
            <ol className="relative space-y-1 border-l border-line pl-5">
              {items.map((i) => (
                <li key={i.id} className="relative">
                  <span className={`absolute -left-[25px] top-4 h-2.5 w-2.5 rounded-full ring-4 ring-bg ${i.source_kind === "x" ? "bg-fg" : i.source_kind === "rss" || i.source_kind === "gnews" ? "bg-sky-500" : "bg-orange-400"}`} />
                  <OutLink href={i.url} clusterId={c.id} source={i.source_name} kind={i.source_kind}
                    className="group block rounded-xl p-3 transition hover:bg-card">
                    <div className="flex items-center gap-2 text-xs text-muted">
                      <Favicon domain={i.source_domain} size={14} />
                      <span className="font-medium text-fg">{i.source_name}</span>
                      <span>· {KIND_LABEL[i.source_kind]}</span>
                      <span>· {new Date(i.published_at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" })} IST</span>
                    </div>
                    <div className="mt-1 leading-snug group-hover:text-accent">{i.source_kind === "x" ? truncate(i.snippet, 280) : i.title}</div>
                  </OutLink>
                </li>
              ))}
            </ol>
          </section>
        </article>

        <aside className="space-y-5 lg:sticky lg:top-20 lg:self-start">
          <VerifyMeter c={c} />
          <div className="rounded-2xl border border-line bg-card p-4">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted">Coverage</span>
            <CoverageBar c={c} className="mt-3 h-2" />
            <div className="mt-2 flex gap-4 text-xs text-muted">
              <span className="flex items-center gap-1"><i className="h-2 w-2 rounded-full bg-sky-500" />Outlets {c.source_count}</span>
              <span className="flex items-center gap-1"><i className="h-2 w-2 rounded-full bg-fg" />X {c.x_count}</span>
              <span className="flex items-center gap-1"><i className="h-2 w-2 rounded-full bg-orange-400" />Community {community.length}</span>
            </div>
            {lead && (
              <OutLink href={lead.url} clusterId={c.id} source={lead.source_name} kind={lead.source_kind}
                className="mt-4 flex items-center justify-center gap-2 rounded-xl bg-fg px-4 py-2.5 text-sm font-medium text-bg transition hover:opacity-90">
                Read at {lead.source_name} ↗
              </OutLink>
            )}
          </div>
          {xPosts.length > 0 && (
            <div className="rounded-2xl border border-line bg-card p-4">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted">On X</span>
              <div className="mt-2 space-y-2">
                {xPosts.slice(0, 5).map((x) => (
                  <OutLink key={x.id} href={x.url} clusterId={c.id} source={x.source_name} kind="x" className="block rounded-xl border border-line p-3 text-sm transition hover:border-fg/30">
                    <div className="text-xs font-medium">{x.author}</div>
                    <p className="mt-1 leading-snug text-muted">{truncate(x.snippet, 200)}</p>
                  </OutLink>
                ))}
              </div>
            </div>
          )}
          {c.tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">{c.tags.map((t) => <Link key={t} href={`/?q=${encodeURIComponent(t)}`} className="rounded-full border border-line px-2.5 py-1 text-xs text-muted hover:text-fg">#{t}</Link>)}</div>
          )}
          {related.length > 0 && (
            <div className="rounded-2xl border border-line bg-card p-4">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted">Related</span>
              <div className="divide-y divide-line">{related.map((r, i) => <StoryCard key={r.id} s={r} variant="compact" pos={i} tab="related" />)}</div>
            </div>
          )}
          <Link href={`/ask?q=${encodeURIComponent(`Tell me more about: ${c.headline}`)}`} className="block rounded-2xl border border-dashed border-line p-4 text-sm text-muted transition hover:border-accent hover:text-fg">✦ Ask a follow-up question about this story</Link>
        </aside>
      </div>
    </main>
  );
}
