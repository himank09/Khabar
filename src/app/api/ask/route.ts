import { NextResponse } from "next/server";
import { askNews } from "@/lib/ask";
import { ensureSchema } from "@/lib/db";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function POST(req: Request) {
  const { q, history } = await req.json().catch(() => ({}));
  const question = String(q ?? "").trim().slice(0, 400);
  if (!question) return NextResponse.json({ error: "empty question" }, { status: 400 });
  await ensureSchema();
  const res = await askNews(question, Array.isArray(history) ? history.slice(-6) : []);
  return NextResponse.json(res);
}
