import { ensureSchema, sql } from "./db";
import { dbDown } from "./fallback";

/**
 * Tiny Postgres-backed cache (kv_cache table). Serves a fresh value if it is younger than ttlMs,
 * otherwise recomputes. If recomputing fails, the last good value is served instead (stale-if-error).
 */
const mem = new Map<string, { at: number; value: unknown }>();

export async function cached<T>(key: string, ttlMs: number, fn: () => Promise<T | null>): Promise<T | null> {
  let hit: { value: T; updated_at: Date } | undefined;
  try {
    if (dbDown()) throw new Error("db down");
    await ensureSchema();
    [hit] = await sql<{ value: T; updated_at: Date }[]>`select value, updated_at from kv_cache where key = ${key}`;
  } catch {
    // No database: keep a per-instance memory cache so pages still render.
    const m = mem.get(key);
    if (m && Date.now() - m.at < ttlMs) return m.value as T;
    try {
      const value = await fn();
      if (value !== null && value !== undefined) mem.set(key, { at: Date.now(), value });
      return value ?? (m?.value as T) ?? null;
    } catch {
      return (m?.value as T) ?? null;
    }
  }
  if (hit && Date.now() - new Date(hit.updated_at).getTime() < ttlMs) return hit.value;
  try {
    const value = await fn();
    if (value === null || value === undefined) return hit?.value ?? null;
    await sql`insert into kv_cache (key, value, updated_at) values (${key}, ${sql.json(value as never)}, now())
      on conflict (key) do update set value = excluded.value, updated_at = now()`;
    return value;
  } catch {
    return hit?.value ?? null;
  }
}

export async function getJson<T>(url: string, opts: { timeoutMs?: number; headers?: Record<string, string> } = {}): Promise<T> {
  const res = await fetch(url, {
    headers: { "user-agent": "Khabar/1.0 (news aggregator; https://github.com/himank09/khabar)", accept: "application/json", ...opts.headers },
    signal: AbortSignal.timeout(opts.timeoutMs ?? 6000),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${new URL(url).hostname}`);
  return res.json() as Promise<T>;
}
