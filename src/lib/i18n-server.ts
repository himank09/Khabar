import { cookies } from "next/headers";
import { cached } from "./cache";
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

export async function getDict(code: string): Promise<Dict> {
  if (code === "en") return EN;
  if (code === "hi") return HI;
  const lang = langOf(code);
  if (lang.code === "en" || !hasLLM()) return EN;
  // After a failed translation, serve English for a few minutes instead of making every page wait on the LLM.
  if (Date.now() - (failedAt.get(lang.code) ?? 0) < 5 * 60e3) return EN;
  const d = await cached<Dict>(`ui:${DICT_VERSION}:${lang.code}`, 30 * 24 * 3600e3, async () => {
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
