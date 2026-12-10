export const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";

export async function fetchText(url: string, opts: { timeoutMs?: number; headers?: Record<string, string> } = {}) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), opts.timeoutMs ?? 10000);
  try {
    const res = await fetch(url, {
      headers: { "user-agent": UA, accept: "*/*", "accept-language": "en-IN,en;q=0.9", ...opts.headers },
      signal: ctrl.signal,
      redirect: "follow",
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${new URL(url).hostname}`);
    return await res.text();
  } finally {
    clearTimeout(t);
  }
}

export async function fetchJson<T = unknown>(url: string, opts: { timeoutMs?: number; headers?: Record<string, string> } = {}) {
  const txt = await fetchText(url, { ...opts, headers: { accept: "application/json", ...opts.headers } });
  return JSON.parse(txt) as T;
}
