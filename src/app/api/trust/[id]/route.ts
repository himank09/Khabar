import { NextResponse } from "next/server";
import { ensureSchema, sql } from "@/lib/db";

export const dynamic = "force-dynamic";

// Full explainable breakdown for a story: score, label, per-signal contributions, claim matrix, fact-checks.
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await ensureSchema();
  const [r] = await sql`select id::int, headline, trust, trust_llm, factcheck from clusters where id = ${Number(id)}`;
  if (!r) return NextResponse.json({ error: "not found" }, { status: 404 });
  return NextResponse.json(r, { headers: { "cache-control": "public, s-maxage=60" } });
}
