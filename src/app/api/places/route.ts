import { NextResponse } from "next/server";
import { getJson } from "@/lib/cache";

export const dynamic = "force-dynamic";

/** Place search for the weather card (Open-Meteo geocoding), or reverse lookup with ?lat=&lon=. */
export async function GET(req: Request) {
  const u = new URL(req.url);
  const q = (u.searchParams.get("q") || "").trim().slice(0, 60);
  const lat = u.searchParams.get("lat"), lon = u.searchParams.get("lon");
  try {
    if (lat && lon) {
      const r = await getJson<{ city?: string; locality?: string; principalSubdivision?: string; countryName?: string; countryCode?: string }>(
        `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${Number(lat)}&longitude=${Number(lon)}&localityLanguage=en`, { timeoutMs: 4000 });
      return NextResponse.json({ name: r.city || r.locality || r.principalSubdivision || "My location", region: r.principalSubdivision || "", cc: r.countryCode || "" }, { headers: { "cache-control": "private, no-store" } });
    }
    if (q.length < 2) return NextResponse.json({ results: [] });
    const lang = (u.searchParams.get("lang") || "en").slice(0, 5);
    const r = await getJson<{ results?: { id: number; name: string; latitude: number; longitude: number; admin1?: string; country?: string; country_code?: string }[] }>(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=6&language=${encodeURIComponent(lang)}&format=json`, { timeoutMs: 4000 });
    const results = (r.results ?? []).map((p) => ({ id: p.id, name: p.name, region: [p.admin1, p.country].filter(Boolean).join(", "), cc: p.country_code ?? "", lat: p.latitude, lon: p.longitude }));
    return NextResponse.json({ results }, { headers: { "cache-control": "public, s-maxage=86400" } });
  } catch (e) {
    console.error("places", (e as Error).message);
    return NextResponse.json({ results: [], name: "My location" });
  }
}
