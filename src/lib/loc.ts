import { cookies } from "next/headers";

/** A place the reader chose (GPS, search or a chip), saved in the kh_loc cookie so the server renders it on the next load. */
export interface SavedPlace { name: string; region?: string; cc?: string; lat: number; lon: number; src: "gps" | "search" }

export async function savedPlace(): Promise<SavedPlace | null> {
  try {
    const raw = (await cookies()).get("kh_loc")?.value;
    if (!raw) return null;
    const p = JSON.parse(decodeURIComponent(raw)) as SavedPlace;
    if (!p || typeof p.name !== "string" || !Number.isFinite(p.lat) || !Number.isFinite(p.lon) || Math.abs(p.lat) > 90 || Math.abs(p.lon) > 180) return null;
    return { name: p.name.slice(0, 80), region: p.region?.slice(0, 80), cc: p.cc?.slice(0, 3), lat: p.lat, lon: p.lon, src: p.src === "gps" ? "gps" : "search" };
  } catch { return null; }
}
