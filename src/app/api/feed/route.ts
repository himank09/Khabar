import { NextResponse, after } from "next/server";
import { isStale, runIngest } from "@/lib/ingest";
import { getFeed, getFeedIds } from "@/lib/queries";
import { dbDown } from "@/lib/fallback";
import { TABS } from "@/lib/tabs";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request) {
  const u = new URL(req.url);
  const rawTab = u.searchParams.get("tab");
  const tab = rawTab && TABS.includes(rawTab) ? rawTab : "Top";
  const q = u.searchParams.get("q")?.trim().slice(0, 100) || undefined;
  const idsOnly = u.searchParams.get("idsOnly") === "1";
  const category = ["Top", "Near you", "For you"].includes(tab) ? undefined : tab;
  // Open pages poll this periodically: if the scheduled job is late, that poll starts a refresh (the DB lock prevents overlaps).
  try { if (!dbDown() && await isStale(20)) after(() => runIngest("lazy").catch(() => {})); } catch {}
  if (idsOnly) {
    const ids = await getFeedIds({ category, q, limit: 20 });
    return NextResponse.json(
      { stories: ids.map((id) => ({ id })) },
      { headers: { "cache-control": "public, max-age=0, s-maxage=120, stale-while-revalidate=240" } },
    );
  }
  const stories = await getFeed({ category, q, limit: 40, full: true });
  return NextResponse.json({ stories }, { headers: { "cache-control": "public, max-age=0, s-maxage=120, stale-while-revalidate=240" } });
}
