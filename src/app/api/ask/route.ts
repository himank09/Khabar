import { NextResponse } from "next/server";
import { askNews } from "@/lib/ask";
import { ensureSchema } from "@/lib/db";
import { currentLang } from "@/lib/i18n-server";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function POST(req: Request) {
  const { q, history } = await req.json().catch(() => ({}));
  const question = String(q ?? "").trim().slice(0, 400);
  if (!question) return NextResponse.json({ error: "empty question" }, { status: 400 });
  await ensureSchema();
  const lang = await currentLang();
  const res = await askNews(question, Array.isArray(history) ? history.slice(-6) : [], `${lang.name} (${lang.native})`);
  return NextResponse.json(res);
}
