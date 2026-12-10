import { NextResponse } from "next/server";
import { checkPassword, setAdminCookie } from "@/lib/auth";

// One-click access link for reviewers: /api/admin/access?key=<ADMIN_PASSWORD>
export async function GET(req: Request) {
  const u = new URL(req.url);
  if (!checkPassword(u.searchParams.get("key") ?? "")) return NextResponse.redirect(new URL("/admin/login?err=1", req.url));
  await setAdminCookie();
  return NextResponse.redirect(new URL("/admin", req.url));
}
