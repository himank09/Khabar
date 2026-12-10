import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

const COOKIE = "kh_admin";

function token() {
  const pw = process.env.ADMIN_PASSWORD || "khabar-admin";
  return createHmac("sha256", pw).update("khabar-admin-v1").digest("hex");
}

export function checkPassword(pw: string) {
  const a = Buffer.from(pw), b = Buffer.from(process.env.ADMIN_PASSWORD || "khabar-admin");
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function isAdmin() {
  const c = (await cookies()).get(COOKIE)?.value;
  return c === token();
}

export async function setAdminCookie() {
  (await cookies()).set(COOKIE, token(), { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 14 });
}

export async function clearAdminCookie() {
  (await cookies()).delete(COOKIE);
}
