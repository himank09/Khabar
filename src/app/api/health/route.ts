import { NextResponse } from "next/server";
import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Uptime check: the site itself is up if this answers; `db` says whether Postgres is reachable. */
export async function GET() {
  const t = Date.now();
  try {
    await Promise.race([sql`select 1`, new Promise((_, rej) => setTimeout(() => rej(new Error("timeout after 8s")), 8000))]);
    return NextResponse.json({ ok: true, db: "ok", ms: Date.now() - t });
  } catch (e) {
    const msg = String((e as Error)?.message || e).replace(/postgres(ql)?:\/\/\S+/g, "[url]").slice(0, 200);
    return NextResponse.json({ ok: true, db: "down", fallback: "live RSS feed", error: msg, ms: Date.now() - t });
  }
}
