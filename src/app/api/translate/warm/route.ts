import { NextResponse } from "next/server";
import { getFeedIds } from "@/lib/queries";
import { translateCards } from "@/lib/translate";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Called by the scheduler after each ingest: translates the top stories ahead of time so readers never wait. */
export async function GET(req: Request) {
  if (req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const u = new URL(req.url);
  const langs = (u.searchParams.get("lang") || "hi").split(",").slice(0, 3);
  const ids = await getFeedIds({ limit: 60 });
  const out: Record<string, number> = {};
  for (const l of langs) out[l] = Object.keys(await translateCards(ids, l)).length;
  return NextResponse.json({ ok: true, stories: ids.length, translated: out });
}
