import { NextResponse } from "next/server";
import { translateCards, translateStory } from "@/lib/translate";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * /api/translate?id=123&lang=hi       → headline + summary of one story
 * /api/translate?ids=1,2,3&lang=hi    → headline + one-line summary of many stories (one batched call)
 */
export async function GET(req: Request) {
  const u = new URL(req.url);
  const lang = (u.searchParams.get("lang") || "en").slice(0, 5);
  const cache = { "cache-control": "public, s-maxage=600, stale-while-revalidate=3600" };
  try {
    if (u.searchParams.get("id")) {
      const t = await translateStory(Number(u.searchParams.get("id")), lang);
      return NextResponse.json(t ?? {}, { headers: t ? cache : {} });
    }
    const ids = (u.searchParams.get("ids") || "").split(",").map(Number).filter((n) => Number.isFinite(n) && n > 0);
    return NextResponse.json(await translateCards(ids, lang), { headers: cache });
  } catch {
    return NextResponse.json({}, { status: 200 });
  }
}
