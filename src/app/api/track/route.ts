import { NextResponse } from "next/server";
import { ensureSchema, sql } from "@/lib/db";
import { dbDown } from "@/lib/fallback";

const ALLOWED = new Set(["page_view", "story_view", "story_open", "source_click", "dwell", "search", "tab_view", "ask", "eli5_toggle", "refresh_pill", "feedback_less", "feedback_mute", "feedback_hide"]);
const BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse|vercel-screenshot|facebookexternalhit|curl|wget|python/i;

function device(ua: string) {
  if (/ipad|tablet/i.test(ua)) return "tablet";
  if (/mobi|android|iphone/i.test(ua)) return "mobile";
  return "desktop";
}

export async function POST(req: Request) {
  const ua = req.headers.get("user-agent") ?? "";
  if (BOT.test(ua) || dbDown()) return new NextResponse(null, { status: 204 });
  const origin = req.headers.get("origin");
  const host = req.headers.get("host");
  if (origin && host) {
    try { if (new URL(origin).host !== host) return new NextResponse(null, { status: 403 }); } catch { return new NextResponse(null, { status: 403 }); }
  }
  let body: { v?: string; s?: string; path?: string; ref?: string | null; events?: { type: string; cluster_id?: number; target?: string; value?: number; meta?: Record<string, unknown> }[] };
  try { body = await req.json(); } catch { return new NextResponse(null, { status: 400 }); }
  const events = (body.events ?? []).filter((e) => ALLOWED.has(e.type)).slice(0, 50);
  if (!events.length || !body.v) return new NextResponse(null, { status: 204 });
  await ensureSchema();
  const dec = (v: string | null) => { try { return v ? decodeURIComponent(v) : null; } catch { return v; } };
  const country = req.headers.get("x-vercel-ip-country");
  const city = dec(req.headers.get("x-vercel-ip-city"));
  let referrer: string | null = null;
  try { if (body.ref) { const h = new URL(body.ref).hostname; referrer = h === req.headers.get("host") ? null : h.replace(/^www\./, ""); } } catch {}
  const rows = events.map((e) => ({
    visitor_id: String(body.v).slice(0, 40), session_id: String(body.s ?? "").slice(0, 40), type: e.type,
    path: String(body.path ?? "").slice(0, 300), cluster_id: Number.isFinite(e.cluster_id) ? e.cluster_id! : null,
    target: e.target ? String(e.target).slice(0, 300) : null, value: Number.isFinite(e.value) ? e.value! : null,
    meta: e.meta ? JSON.stringify(e.meta).slice(0, 1000) : null, country, city, device: device(ua), referrer,
  }));
  await sql`insert into events ${sql(rows.map((r) => ({ ...r, meta: r.meta ? JSON.parse(r.meta) : null })) as never, "visitor_id", "session_id", "type", "path", "cluster_id", "target", "value", "meta", "country", "city", "device", "referrer")}`;
  return new NextResponse(null, { status: 204 });
}
