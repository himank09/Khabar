import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getRelated, getStory } from "@/lib/queries";
import { CoverageBar, Favicon, TRUST_HEX, TrustBadge, VerifyMeter } from "@/components/Badges";
import { TrustPanel } from "@/components/TrustPanel";
import { ensureSchema, sql } from "@/lib/db";
import { sharedCached } from "@/lib/cache";
import { guard } from "@/lib/fallback";
import { OutLink, Tracker } from "@/components/Tracker";
import { StoryBody } from "@/components/StoryBody";
import { StoryCard } from "@/components/StoryCard";
import { displayHeadline } from "@/components/Headline";
import { StoryHeadline, TimelineTitle, TranslationSeed } from "@/components/Translated";
import { cachedCardTranslations, translateTexts } from "@/lib/translate";
import { verification } from "@/lib/verify";
import { serverT } from "@/lib/i18n-server";
import { Visual } from "@/components/Visual";
import { ThemeSync } from "@/components/ThemeSync";
import { themeVars } from "@/lib/theme";
import { timeAgo, truncate } from "@/lib/text";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const numId = Number(id);
  if (!Number.isSafeInteger(numId) || numId <= 0) return { title: "Story not found" };
  const s = await getStory(numId).catch(() => null);
  if (!s) return { title: "Story not found" };
  return { title: s.cluster.headline, description: s.cluster.summary?.tldr ?? s.cluster.snippet, openGraph: { images: s.cluster.image ? [s.cluster.image] : [] } };
}

const KIND_LABEL: Record<string, string> = { rss: "Outlet", gnews: "Outlet", x: "X", reddit: "Reddit", hn: "Hacker News", bluesky: "Bluesky" };

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-[28px] bg-[var(--s1)] p-5">
      <h2 className="font-mono text-[10px] uppercase tracking-[.2em] text-muted">{title}</h2>
      {children}
    </section>
  );
}

export default async function StoryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: raw } = await params;
  const id = Number(raw);
  if (!Number.isSafeInteger(id) || id <= 0) notFound();
  const data = await getStory(id);
  if (!data) notFound();
  const { cluster: c, items } = data;
  const related = await getRelated(id, c.tags, c.category);
  type TrustExtra = { trust_llm: import("@/lib/trust/engine").LlmTrust | null; factcheck: import("@/lib/trust/engine").FactCheckHit[] | null };
  const [trustExtra] = id >= 9_000_000_000
    ? []
    : await guard<TrustExtra[]>(
        () => sharedCached(["story-trust", String(id)], 120, ["khabar-feed"], async () => {
          await ensureSchema();
          return [...(await sql<TrustExtra[]>`select trust_llm, factcheck from clusters where id = ${id}`)];
        }),
        () => [],
      );
  const outlets = items.filter((i) => i.source_kind === "rss" || i.source_kind === "gnews");
  const xPosts = items.filter((i) => i.source_kind === "x");
  const community = items.filter((i) => ["reddit", "hn", "bluesky"].includes(i.source_kind));
  const lead = outlets[0] ?? items[0];
  const { t, lang } = await serverT();
  const trustLine0 = c.trust?.headline ?? verification(c).detail;
  const [trustLine] = await translateTexts([trustLine0], lang.code, `trusth:${trustLine0}`, 30 * 24 * 3600e3, { wait: false }).catch(() => [trustLine0]);
  const seed = lang.code === "en" ? {} : await cachedCardTranslations([c.id, ...related.map((r) => r.id)], lang.code).catch(() => ({}));
  const shown = displayHeadline(c);

  return (
    <TranslationSeed lang={lang.code} data={seed}>
    <main id="main" tabIndex={-1} className="pb-24 outline-none" style={themeVars(c.category)}>
      <Tracker clusterId={c.id} category={c.category} tags={c.tags} />
      <ThemeSync cat={c.category} />

      {/* header: headline and a big trust gauge beside the picture (shown whole, in a fixed 16:9 frame) */}
      <section className="mx-auto max-w-[1280px] px-4 pt-4">
        <Link href="/" className="state morph mb-5 inline-flex w-fit items-center gap-1.5 bg-[var(--s2)] px-4 py-2 text-sm text-fg/85"><span aria-hidden>←</span> {t("allStories")}</Link>
        <div className="grid items-center gap-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-10">
          <div className="order-2 min-w-0 lg:order-1">
            <div className="rise flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded-full bg-[var(--s2)] px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-[.2em] text-accent">{t(`tab.${c.category}`)}</span>
              {c.location && <span className="text-fg/70">{c.location}</span>}
              <span className="text-fg/60" suppressHydrationWarning>· {t("updated")} {timeAgo(c.last_updated)}</span>
            </div>
            <h1 className="rise mt-4 text-[clamp(30px,4.2vw,56px)] font-semibold leading-[1.06] tracking-tight" style={{ viewTransitionName: `story-title-${c.id}`, animationDelay: ".06s" }}>
              <StoryHeadline s={c} />
            </h1>
            <div className="rise mt-3 space-y-1 text-sm text-fg/60" style={{ animationDelay: ".12s" }}>
              {shown !== c.headline && <p>{t("plainHeadline")}: <span className="text-fg/85">{c.headline}</span></p>}
              {c.original_headline && c.original_headline !== c.headline && <p>{t("originalHeadline")}: <span className="italic">“{c.original_headline}”</span></p>}
            </div>
            <a href="#why" className="rise state mt-6 flex w-fit items-center gap-4 rounded-[28px] bg-[var(--s2)] py-3 pl-3 pr-6" style={{ ["--tc" as string]: TRUST_HEX[verification(c).level], animationDelay: ".18s" }}>
              <TrustBadge c={c} size="lg" />
              <span className="max-w-[18rem] text-sm leading-snug text-fg/80">{trustLine} <span className="text-accent">{t("whyRating")} ↓</span></span>
            </a>
          </div>
          <Visual src={c.image} id={c.id} category={c.category} word={c.emphasis} alt={c.headline} vt={`story-img-${c.id}`} eager
            className="order-1 aspect-[16/9] w-full rounded-[28px] lg:order-2" />
        </div>
      </section>

      <div className="mx-auto mt-10 grid max-w-[1280px] gap-10 px-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <article className="min-w-0 space-y-8">
          <div className="flex flex-wrap items-center gap-3 text-sm text-muted">
            <span>{c.source_count} {t("outlets")} · {c.x_count} {t("xPosts")} · {community.length} {t("community")}</span>
            <CoverageBar c={c} className="h-1.5 max-w-[220px]" />
          </div>
          <StoryBody id={c.id} headline={c.headline} summary={c.summary} fallback={c.snippet || "Summary is being prepared. Read the original reports below."} />
          {c.summary && <p className="text-xs text-muted">{t("aiNote")}</p>}
          <TrustPanel id={c.id} trust={c.trust} llm={trustExtra?.trust_llm} factcheck={trustExtra?.factcheck} wide />

          <section>
            <h2 className="display mb-4 text-3xl"><em className="kw">{t("timeline")}</em></h2>
            <ol className="relative space-y-2 pl-6">
              <span aria-hidden className="absolute bottom-2 left-[5px] top-2 w-px" style={{ background: "linear-gradient(var(--accent), transparent)" }} />
              {items.map((i) => (
                <li key={i.id} className="reveal relative">
                  <span aria-hidden className={`absolute -left-[23px] top-5 h-3 w-3 rounded-full ring-4 ring-[var(--bg)] ${i.source_kind === "x" ? "bg-white" : i.source_kind === "rss" || i.source_kind === "gnews" ? "bg-accent" : "bg-fg/40"}`} />
                  <OutLink href={i.url} clusterId={c.id} source={i.source_name} kind={i.source_kind}
                    className="glow-card group block rounded-[20px] p-4">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                      <Favicon domain={i.source_domain} size={16} />
                      <span className="font-medium text-fg">{i.source_name}</span>
                      <span>· {KIND_LABEL[i.source_kind]}</span>
                      <span>· {new Date(i.published_at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" })} IST</span>
                      <span aria-hidden className="ml-auto opacity-0 transition group-hover:opacity-100">↗</span>
                    </div>
                    <div className="mt-1.5 leading-snug transition group-hover:text-cink">{i.source_kind === "x" ? truncate(i.snippet, 280) : <TimelineTitle storyId={c.id} itemId={i.id} title={i.title} />}</div>
                  </OutLink>
                </li>
              ))}
            </ol>
          </section>
        </article>

        <aside aria-label={t("verification")} className="space-y-5 lg:sticky lg:top-20 lg:self-start">
          <VerifyMeter c={c} />
          <Panel title={t("coverage")}>
            <CoverageBar c={c} className="mt-3 h-2" />
            <div className="mt-2.5 flex gap-4 text-xs text-muted">
              <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-accent" />Outlets {c.source_count}</span>
              <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-white" />X {c.x_count}</span>
              <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-fg/40" />Community {community.length}</span>
            </div>
            {lead && (
              <OutLink href={lead.url} clusterId={c.id} source={lead.source_name} kind={lead.source_kind}
                className="mt-4 flex items-center justify-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold text-[var(--on-accent)] transition hover:scale-[1.02]"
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
            <span className="mt-1 block text-xs text-muted">{t("askNote")}</span>
          </Link>
        </aside>
      </div>
    </main>
    </TranslationSeed>
  );
}
