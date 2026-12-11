"use client";

export type LocPlace = { name: string; region?: string; cc?: string; lat: number; lon: number };

/** Saves the reader's place in a cookie (read by the server for weather, Near you and local news) and in localStorage. */
export function saveLocation(p: LocPlace, src: "gps" | "search") {
  const v = { name: p.name, region: p.region?.split(",")[0].trim() || "", cc: p.cc || (p.region?.includes("India") ? "IN" : ""), lat: Math.round(p.lat * 1e4) / 1e4, lon: Math.round(p.lon * 1e4) / 1e4, src };
  try { localStorage.setItem("kh_loc", JSON.stringify(v)); } catch {}
  document.cookie = `kh_loc=${encodeURIComponent(JSON.stringify(v))}; path=/; max-age=31536000; samesite=lax`;
}

/** Asks the browser for a precise position (after a click), then names it with a free reverse-geocoder. */
export function locateMe(): Promise<LocPlace> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(Object.assign(new Error("unsupported"), { code: 0 }));
    navigator.geolocation.getCurrentPosition(async (pos) => {
      const { latitude: lat, longitude: lon } = pos.coords;
      const r = await fetch(`/api/places?lat=${lat}&lon=${lon}`).then((x) => x.json()).catch(() => ({} as { name?: string; region?: string; cc?: string }));
      resolve({ name: r.name || "My location", region: r.region, cc: r.cc, lat, lon });
    }, reject, { enableHighAccuracy: true, timeout: 10000, maximumAge: 120000 });
  });
}
