/** Thin provider-agnostic LLM layer. Gemini (free tier) first, Groq as a fallback. Everything degrades gracefully without keys. */
const GEMINI = "https://generativelanguage.googleapis.com/v1beta";

export const llmStats = { calls: 0, failures: 0, embedCalls: 0, provider: "" as string };

export function hasLLM() {
  return Boolean(process.env.GEMINI_API_KEY || process.env.GROQ_API_KEY);
}
export function hasEmbeddings() {
  return Boolean(process.env.GEMINI_API_KEY);
}

const STATIC_MODELS = ["gemini-flash-lite-latest", "gemini-flash-latest"];
let discovered: string[] | null = null;
let discoveredAt = 0;

/**
 * Ask the API which text models this key can actually use (names change as Google retires versions),
 * preferring cheap "flash-lite" then "flash" models, newest first. Cached for 6 hours per instance.
 */
async function discoverModels(): Promise<string[]> {
  if (discovered && Date.now() - discoveredAt < 6 * 3600e3) return discovered;
  try {
    const res = await fetch(`${GEMINI}/models?pageSize=200&key=${process.env.GEMINI_API_KEY}`, { signal: AbortSignal.timeout(5000) });
    const data: { models?: { name: string; supportedGenerationMethods?: string[] }[] } = await res.json();
    const names = (data.models ?? [])
      .filter((m) => m.supportedGenerationMethods?.includes("generateContent"))
      .map((m) => m.name.replace(/^models\//, ""))
      .filter((n) => /flash/.test(n) && !/(image|tts|audio|live|thinking|exp|embedding|8b)/.test(n));
    const ver = (n: string) => Number(n.match(/gemini-(\d+(?:\.\d+)?)/)?.[1] ?? 0);
    names.sort((a, b) => Number(/lite/.test(b)) - Number(/lite/.test(a)) || ver(b) - ver(a) || Number(/latest/.test(b)) - Number(/latest/.test(a)));
    discovered = names.slice(0, 6);
  } catch {
    discovered = [];
  }
  discoveredAt = Date.now();
  return discovered;
}

async function geminiModels() {
  const found = await discoverModels();
  return [process.env.GEMINI_MODEL, ...STATIC_MODELS, ...found].filter((m, i, a): m is string => Boolean(m) && a.indexOf(m) === i);
}
let workingGeminiModel: string | null = null;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function geminiGenerate(prompt: string, json: boolean, temperature: number, timeoutMs: number): Promise<string> {
  const key = process.env.GEMINI_API_KEY!;
  const all = await geminiModels();
  const models = workingGeminiModel ? [workingGeminiModel, ...all.filter((m) => m !== workingGeminiModel)] : all;
  let lastErr: Error | null = null;
  const tried: string[] = [];
  const call = (model: string) => fetch(`${GEMINI}/models/${model}:generateContent?key=${key}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: { temperature, ...(json ? { responseMimeType: "application/json" } : {}), maxOutputTokens: 8192 },
    }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  for (const model of models) {
    let res = await call(model);
    // "overloaded" is usually momentary: one short retry before moving on
    if (res.status === 503) { await sleep(1200); res = await call(model); }
    if ([400, 404, 429, 500, 503].includes(res.status)) {
      const body = (await res.text()).replace(/\s+/g, " ");
      tried.push(`${model}=${res.status}`);
      lastErr = new Error(`gemini all failed [${tried.join(", ")}]: ${body.match(/"message": "([^"]{0,220})/)?.[1] ?? body.slice(0, 160)}`);
      if (workingGeminiModel === model) workingGeminiModel = null;
      continue; // model unavailable, overloaded or rate-limited: try the next one
    }
    if (!res.ok) throw new Error(`gemini ${model} HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? "").join("") ?? "";
    if (!text) throw new Error("gemini: empty response");
    workingGeminiModel = model;
    llmStats.provider = `gemini:${model}`;
    return text;
  }
  throw lastErr ?? new Error("gemini: no model available");
}

async function groqGenerate(prompt: string, json: boolean, temperature: number, timeoutMs: number): Promise<string> {
  const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${process.env.GROQ_API_KEY}` },
    body: JSON.stringify({
      model: process.env.GROQ_MODEL || "llama-3.3-70b-versatile",
      messages: [{ role: "user", content: prompt }],
      temperature,
      ...(json ? { response_format: { type: "json_object" } } : {}),
    }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`groq HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const data = await res.json();
  llmStats.provider = `groq:${data.model}`;
  return data.choices?.[0]?.message?.content ?? "";
}

export async function generate(prompt: string, opts: { json?: boolean; temperature?: number; timeoutMs?: number } = {}): Promise<string> {
  const { json = false, temperature = 0.2, timeoutMs = 25000 } = opts;
  llmStats.calls++;
  const errors: string[] = [];
  if (process.env.GEMINI_API_KEY) {
    try { return await geminiGenerate(prompt, json, temperature, timeoutMs); } catch (e) { errors.push((e as Error).message); }
  }
  if (process.env.GROQ_API_KEY) {
    try { return await groqGenerate(prompt, json, temperature, timeoutMs); } catch (e) { errors.push((e as Error).message); }
  }
  llmStats.failures++;
  throw new Error(errors.join(" | ") || "no LLM configured");
}

export function parseJsonLoose<T>(s: string): T {
  const cleaned = s.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "").trim();
  try { return JSON.parse(cleaned) as T; } catch {
    const start = cleaned.search(/[[{]/);
    const end = Math.max(cleaned.lastIndexOf("}"), cleaned.lastIndexOf("]"));
    return JSON.parse(cleaned.slice(start, end + 1)) as T;
  }
}

/** Batched embeddings (Gemini). Returns null entries on failure so callers can fall back to lexical similarity. */
export async function embed(texts: string[], taskType: "CLUSTERING" | "RETRIEVAL_QUERY" | "RETRIEVAL_DOCUMENT" = "CLUSTERING"): Promise<(number[] | null)[]> {
  if (!process.env.GEMINI_API_KEY || !texts.length) return texts.map(() => null);
  const model = process.env.GEMINI_EMBED_MODEL || "gemini-embedding-001";
  const out: (number[] | null)[] = [];
  for (let i = 0; i < texts.length; i += 100) {
    const chunk = texts.slice(i, i + 100);
    try {
      llmStats.embedCalls++;
      const res = await fetch(`${GEMINI}/models/${model}:batchEmbedContents?key=${process.env.GEMINI_API_KEY}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          requests: chunk.map((t) => ({ model: `models/${model}`, content: { parts: [{ text: t.slice(0, 2000) }] }, taskType, outputDimensionality: 256 })),
        }),
        signal: AbortSignal.timeout(20000),
      });
      if (!res.ok) throw new Error(`embed HTTP ${res.status}`);
      const data = await res.json();
      for (const e of data.embeddings ?? []) out.push(e.values ?? null);
      while (out.length < i + chunk.length) out.push(null);
    } catch {
      for (let k = 0; k < chunk.length; k++) out.push(null);
    }
  }
  return out;
}
