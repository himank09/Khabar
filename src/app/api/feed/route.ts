import { NextResponse } from "next/server";
import { getFeed } from "@/lib/queries";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const u = new URL(req.url);
  const tab = u.searchParams.get("tab") || "Top";
  const q = u.searchParams.get("q") || undefined;
  const stories = await getFeed({ category: ["Top", "Near you", "For you"].includes(tab) ? undefined : tab, q, limit: 40 });
  return NextResponse.json({ stories }, { headers: { "cache-control": "public, s-maxage=30, stale-while-revalidate=60" } });
}
