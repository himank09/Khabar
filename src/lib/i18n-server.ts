import { cookies } from "next/headers";
import { after } from "next/server";
import { cached, l1Cached } from "./cache";
import { ensureSchema, sql } from "./db";
import { dbDown } from "./fallback";
import { generate, hasLLM, parseJsonLoose } from "./llm";
import { EN, HI, langOf, makeT, type Dict } from "./i18n";

export async function currentLang() {
  const c = await cookies();
  return langOf(c.get("kh_lang")?.value);
}

/**
 * UI strings: English and Hindi are hand-written; every other language is translated once by the LLM
 * and cached in Postgres for a month. If that fails, English is used.
 */
const DICT_VERSION = (() => { let h = 7; for (const c of Object.keys(EN).join("|")) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h.toString(36); })();
const failedAt = new Map<string, number>();
const inflight = new Set<string>();

export async function getDict(code: string): Promise<Dict> {
  if (code === "en") return EN;
  if (code === "hi") return HI;
  const lang = langOf(code);
  if (lang.code === "en" || !hasLLM()) return EN;
  // After a failed translation, serve English for a few minutes instead of making every page wait on the LLM.
  if (Date.now() - (failedAt.get(lang.code) ?? 0) < 5 * 60e3) return EN;
  const key = `ui:${DICT_VERSION}:${lang.code}`;
  if (dbDown()) return EN;
  try {
    const hit = await l1Cached(`dict:${key}`, 30 * 60e3, async () => {
      await ensureSchema();
      const [row] = await sql<{ value: Dict }[]>`select value from kv_cache where key = ${key}`;
      return row?.value ?? null;
    });
    if (hit) return hit;
    // New strings were added since this language was last translated: serve the previous translation (new keys fall
    // back to English) right away, and translate the new version in the background.
    const old = await l1Cached(`dict-old:${lang.code}`, 60e3, async () => {
      await ensureSchema();
      const [row] = await sql<{ value: Dict }[]>`select value from kv_cache where key like ${`ui:%:${lang.code}`} order by updated_at desc limit 1`;
      return row?.value ?? null;
    }, { cacheNull: true });
    // First visit in a brand-new language: English UI now (stories are still translated), native UI from the next page.
    if (!inflight.has(key)) { inflight.add(key); after(() => translateDict(lang, key).then(() => undefined).catch(() => undefined).finally(() => inflight.delete(key))); }
    return old ? { ...EN, ...old } : EN;
  } catch {
    return EN;
  }
}

async function translateDict(lang: ReturnType<typeof langOf>, key: string): Promise<Dict> {
  const d = await cached<Dict>(key, 30 * 24 * 3600e3, async () => {
    const raw = await generate(
      `Translate the VALUES of this JSON object of website UI strings for an Indian news site called Khabar into ${lang.name} (${lang.native}). Keep keys unchanged. Keep "Khabar", "AI", "X" and "UV" as they are. Use natural, short UI wording in the native script. Return only the JSON object.\n\n${JSON.stringify(EN)}`,
      { json: true, temperature: 0.1, timeoutMs: 20000 }
    );
    const obj = parseJsonLoose<Dict>(raw);
    return obj && Object.keys(obj).length > Object.keys(EN).length * 0.8 ? obj : null;
  }).catch(() => null);
  if (!d) failedAt.set(lang.code, Date.now());
  return d ?? EN;
}

export async function serverT() {
  const lang = await currentLang();
  const dict = await getDict(lang.code);
  return { lang, dict, t: makeT(dict) };
}
