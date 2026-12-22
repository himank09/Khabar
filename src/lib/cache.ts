import { unstable_cache, revalidateTag } from "next/cache";
import { ensureSchema, sql } from "./db";
import { dbDown } from "./fallback";

/**
 * Two-tier cache: fast per-instance LRU L1 memory map (with in-flight coalescing) in front of
 * Next.js Data Cache / Postgres kv_cache. Prevents every visitor hit from opening a DB connection
 * or re-transferring static/slow-changing blobs (Wikipedia On-This-Day, markets, scores, weather).
 */
const MAX_MEM = 300;

declare global {
  var __khabarMem: Map<string, { at: number; value: unknown }> | undefined;
  var __khabarInflight: Map<string, Promise<unknown>> | undefined;
  var __khabarMemGen: number | undefined;
}

const mem = globalThis.__khabarMem ?? (globalThis.__khabarMem = new Map());
const inflight = globalThis.__khabarInflight ?? (globalThis.__khabarInflight = new Map());
if (globalThis.__khabarMemGen === undefined) globalThis.__khabarMemGen = 0;

/** LRU lookup: promotes hit to most-recently-used position. */
export function memGet<T>(key: string, ttlMs: number): T | undefined {
  const hit = mem.get(key);
  if (!hit) return undefined;
  if (Date.now() - hit.at >= ttlMs) {
    mem.delete(key);
    return undefined;
  }
  mem.delete(key);
  mem.set(key, hit);
  return hit.value as T;
}

export function memSet(key: string, value: unknown, at = Date.now()) {
  if (mem.has(key)) mem.delete(key);
  mem.set(key, { at, value });
  while (mem.size > MAX_MEM) {
    const oldest = mem.keys().next().value;
    if (oldest === undefined) break;
    mem.delete(oldest);
  }
}

export function invalidateL1(prefix?: string) {
  globalThis.__khabarMemGen = (globalThis.__khabarMemGen ?? 0) + 1;
  if (!prefix) {
    mem.clear();
    return;
  }
  for (const key of mem.keys()) {
    if (key.startsWith(prefix)) mem.delete(key);
  }
}

/**
 * Per-instance L1 TTL cache with LRU eviction, generation guard, and singleflight deduplication.
 * Errors are never cached so fallbacks stay accurate and recoveries are immediate.
 */
export async function l1Cached<T>(
  key: string,
  ttlMs: number,
  fn: () => Promise<T>,
  opts: { cacheNull?: boolean; cacheEmptyArray?: boolean } = {},
): Promise<T> {
  const hit = memGet<T>(key, ttlMs);
  if (hit !== undefined) return hit;

  const running = inflight.get(key);
  if (running) return running as Promise<T>;

  const gen = globalThis.__khabarMemGen ?? 0;
  const p = fn()
    .then((value) => {
      const skipNull = value == null && !opts.cacheNull;
      const skipEmpty = Array.isArray(value) && value.length === 0 && opts.cacheEmptyArray === false;
      if (!skipNull && !skipEmpty && (globalThis.__khabarMemGen ?? 0) === gen) {
        memSet(key, value);
      }
      return value;
    })
    .finally(() => {
      inflight.delete(key);
    });
  inflight.set(key, p);
  return p;
}

/**
 * Shared server cache (Next.js Data Cache across Vercel instances + short per-instance L1 burst shield).
 * Keeps L1 short (<= 15s) so Next.js SWR revalidations are never pinned stale for a second full TTL.
 */
export async function sharedCached<T>(
  keyParts: string[],
  ttlSec: number,
  tags: string[],
  fn: () => Promise<T>,
  opts: { cacheNull?: boolean; cacheEmptyArray?: boolean } = {},
): Promise<T> {
  const l1Key = `sc:${keyParts.join("|")}`;
  const l1TtlMs = Math.min(ttlSec * 1000, 15_000);
  return l1Cached(l1Key, l1TtlMs, async () => {
    try {
      const wrapped = unstable_cache(fn, keyParts, { revalidate: ttlSec, tags });
      return await wrapped();
    } catch (e) {
      const msg = (e as Error)?.message ?? "";
      if (msg.includes("incrementalCache missing") || msg.includes("outside a request")) {
        return fn();
      }
      throw e;
    }
  }, opts);
}

export function revalidateFeedCache() {
  invalidateL1("sc:");
  invalidateL1("ingest:stale");
  invalidateL1("todayline:read");
  invalidateL1("trcard:");
  try {
    revalidateTag("khabar-feed", "max");
  } catch {
    // Safe no-op outside Next.js request lifecycle
  }
}

export async function cached<T>(key: string, ttlMs: number, fn: () => Promise<T | null>): Promise<T | null> {
  const staleL1 = mem.get(key)?.value as T | undefined;
  const l1 = memGet<T>(key, ttlMs);
  if (l1 !== undefined) return l1;

  const flightKey = `kv:${key}`;
  const running = inflight.get(flightKey);
  if (running) return running as Promise<T | null>;

  const p = (async (): Promise<T | null> => {
    let hit: { value: T; updated_at: Date } | undefined;
    try {
      if (dbDown()) throw new Error("db down");
      await ensureSchema();
      [hit] = await sql<{ value: T; updated_at: Date }[]>`select value, updated_at from kv_cache where key = ${key}`;
    } catch {
      // No database: compute and keep in per-instance memory cache so pages still render.
      try {
        const value = await fn();
        if (value !== null && value !== undefined) memSet(key, value);
        return value ?? staleL1 ?? null;
      } catch {
        return staleL1 ?? null;
      }
    }
    if (hit && Date.now() - new Date(hit.updated_at).getTime() < ttlMs) {
      memSet(key, hit.value, new Date(hit.updated_at).getTime());
      return hit.value;
    }
    try {
      const value = await fn();
      if (value === null || value === undefined) return hit?.value ?? staleL1 ?? null;
      try {
        await sql`insert into kv_cache (key, value, updated_at) values (${key}, ${sql.json(value as never)}, now())
          on conflict (key) do update set value = excluded.value, updated_at = now()`;
      } catch {
        // Still return & L1-cache freshly computed value even if DB write fails transiently.
      }
      memSet(key, value);
      return value;
    } catch {
      return hit?.value ?? staleL1 ?? null;
    }
  })().finally(() => {
    inflight.delete(flightKey);
  });

  inflight.set(flightKey, p);
  return p;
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
