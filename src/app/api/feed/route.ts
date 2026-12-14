import { NextResponse, after } from "next/server";
import { isStale, runIngest } from "@/lib/ingest";
import { getFeed } from "@/lib/queries";
import { dbDown } from "@/lib/fallback";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request) {
  const u = new URL(req.url);
  const tab = u.searchParams.get("tab") || "Top";
  const q = u.searchParams.get("q") || undefined;
  // Open pages poll this every 60s: if the scheduled job is late, that poll starts a refresh (the DB lock prevents overlaps).
  try { if (!dbDown() && await isStale(20)) after(() => runIngest("lazy").catch(() => {})); } catch {}
  const stories = await getFeed({ category: ["Top", "Near you", "For you"].includes(tab) ? undefined : tab, q, limit: 40 });
  return NextResponse.json({ stories }, { headers: { "cache-control": "public, s-maxage=60, stale-while-revalidate=120" } });
}
