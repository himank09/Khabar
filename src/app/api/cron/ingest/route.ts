import { NextResponse } from "next/server";
import { runIngest } from "@/lib/ingest";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Called every 10 minutes by GitHub Actions (and cron-job.org as a backup).
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const u = new URL(req.url);
  const provided = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") || u.searchParams.get("key");
  if (secret && provided !== secret) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  try {
    const result = await runIngest(u.searchParams.get("trigger") || "cron");
    return NextResponse.json(result);
  } catch (e) {
    return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 500 });
  }
}
export const POST = GET;
