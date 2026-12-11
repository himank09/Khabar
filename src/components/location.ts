"use client";

export type LocPlace = { name: string; region?: string; cc?: string; lat: number; lon: number };

/** Saves the reader's place in a cookie (read by the server for weather, Near you and local news) and in localStorage. */
export function saveLocation(p: LocPlace, src: "gps" | "search") {
  const v = { name: p.name, region: p.region?.split(",")[0].trim() || "", cc: p.cc || (p.region?.includes("India") ? "IN" : ""), lat: Math.round(p.lat * 1e4) / 1e4, lon: Math.round(p.lon * 1e4) / 1e4, src };
  try { localStorage.setItem("kh_loc", JSON.stringify(v)); } catch {}
  document.cookie = `kh_loc=${encodeURIComponent(JSON.stringify(v))}; path=/; max-age=31536000; samesite=lax`;
}

export type LocError = "denied" | "unavailable" | "timeout" | "unsupported";

function position(opts: PositionOptions): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => navigator.geolocation.getCurrentPosition(resolve, reject, opts));
}

/** Asks the browser for a position (after a click): high accuracy first, then a slower network-based fix if that
 *  times out or is unavailable (common on Windows desktops without GPS). Names it with a free reverse-geocoder. */
export async function locateMe(): Promise<LocPlace> {
  if (typeof navigator === "undefined" || !navigator.geolocation) throw Object.assign(new Error("unsupported"), { kind: "unsupported" as LocError });
  let pos: GeolocationPosition;
  try {
    pos = await position({ enableHighAccuracy: true, timeout: 10000, maximumAge: 120000 });
  } catch (e) {
    const code = (e as GeolocationPositionError).code;
    if (code === 1) throw Object.assign(new Error("denied"), { kind: "denied" as LocError });
    try {
      pos = await position({ enableHighAccuracy: false, timeout: 20000, maximumAge: 600000 });
    } catch (e2) {
      const c2 = (e2 as GeolocationPositionError).code;
      throw Object.assign(new Error("failed"), { kind: (c2 === 1 ? "denied" : c2 === 3 ? "timeout" : "unavailable") as LocError });
    }
  }
  const { latitude: lat, longitude: lon } = pos.coords;
  const r = await fetch(`/api/places?lat=${lat}&lon=${lon}`).then((x) => x.json()).catch(() => ({} as { name?: string; region?: string; cc?: string }));
  return { name: r.name || "My location", region: r.region, cc: r.cc, lat, lon };
}

/** The message key for a location error. */
export function locErrorKey(e: unknown): string {
  const k = (e as { kind?: LocError }).kind;
  return k === "denied" ? "locDenied" : k === "timeout" ? "locTimeout" : k === "unsupported" ? "locUnsupported" : "locUnavailable";
}
