import { NextResponse } from "next/server";
import { getWeather, getWeatherAt, localizeWeather } from "@/lib/today";

export const dynamic = "force-dynamic";

/** /api/weather?lat=&lon=&place= → full conditions. Without coordinates it uses the visitor's IP location. */
export async function GET(req: Request) {
  const u = new URL(req.url);
  const lat = Number(u.searchParams.get("lat"));
  const lon = Number(u.searchParams.get("lon"));
  const place = (u.searchParams.get("place") || "").slice(0, 80) || "Selected place";
  const ok = u.searchParams.has("lat") && Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180;
  // With coordinates the answer is the same for everyone and can sit in the CDN. Without them it depends on this
  // reader's cookie or network, so it must never be cached and served to someone else.
  const w = ok ? await getWeatherAt(Math.round(lat * 100) / 100, Math.round(lon * 100) / 100, place) : await getWeather();
  if (!w) return NextResponse.json({ error: "weather unavailable" }, { status: 502 });
  return NextResponse.json(await localizeWeather(w, (u.searchParams.get("lang") || "en").slice(0, 8)), { headers: { "cache-control": ok ? "public, s-maxage=600, stale-while-revalidate=300" : "private, no-store" } });
}
