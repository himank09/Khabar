"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Fragment, useEffect, useRef, useState } from "react";
import { track } from "@/lib/client";
import { useT } from "./I18n";

interface Msg { role: "user" | "assistant"; content: string; citations?: { n: number; id: number; headline: string; sources: string[] }[] }

const SUGGESTIONS = ["What are the biggest stories in India right now?", "What's moving the markets today?", "Anything new in AI and tech?", "What's happening in world news?", "Any cricket results today?"];

/** Renders **bold**, "- " bullets and [n] citations as links to the story. */
function Rich({ text, cites }: { text: string; cites: Msg["citations"] }) {
  const lines = text.split("\n").filter((l, i, a) => l.trim() || (i > 0 && a[i - 1].trim()));
  const inline = (s: string, key: number) =>
    s.split(/(\*\*[^*]+\*\*|\[\d+\])/g).map((part, i) => {
      if (/^\*\*.+\*\*$/.test(part)) return <b key={`${key}-${i}`}>{part.slice(2, -2)}</b>;
      const m = part.match(/^\[(\d+)\]$/);
      if (m) {
        const c = cites?.find((c) => c.n === Number(m[1]));
        return c ? (
          <Link key={`${key}-${i}`} href={`/story/${c.id}`} title={c.headline}
            className="mx-0.5 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-accent-soft px-1 align-text-top text-[11px] font-semibold text-accent hover:bg-accent hover:text-[var(--on-accent)]">{m[1]}</Link>
        ) : <Fragment key={`${key}-${i}`} />;
      }
      return <Fragment key={`${key}-${i}`}>{part}</Fragment>;
    });
  return (
    <div className="space-y-2 leading-relaxed">
      {lines.map((l, i) => (l.trim().startsWith("- ") || l.trim().startsWith("* ")
        ? <div key={i} className="flex gap-2"><span className="mt-2.5 h-1 w-1 shrink-0 rounded-full bg-muted" /><span>{inline(l.trim().slice(2), i)}</span></div>
        : l.trim() ? <p key={i}>{inline(l, i)}</p> : null))}
    </div>
  );
}

export function AskChat() {
  const params = useSearchParams();
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const t = useT();
  const [busy, setBusy] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const started = useRef(false);

  async function send(q: string) {
    q = q.trim();
    if (!q || busy) return;
    const history = msgs.map(({ role, content }) => ({ role, content }));
    setMsgs((m) => [...m, { role: "user", content: q }]);
    setInput("");
    setBusy(true);
    track({ type: "ask", target: q });
    try {
      const r = await fetch("/api/ask", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ q, history }) });
      const d = await r.json();
      setMsgs((m) => [...m, { role: "assistant", content: d.answer ?? "Something went wrong.", citations: d.citations }]);
    } catch {
      setMsgs((m) => [...m, { role: "assistant", content: "Couldn't reach Khabar. Please try again." }]);
    } finally { setBusy(false); }
  }

  useEffect(() => {
    const q = params.get("q");
    if (q && !started.current) { started.current = true; send(q); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [msgs, busy]);

  return (
    <div className="flex min-h-[calc(100dvh-7rem)] flex-col">
      {!msgs.length && (
        <div className="rise my-auto space-y-6 py-10 text-center">
          <div>
            <h1 className="display text-6xl md:text-7xl"><em className="kw">{t("askTheNews")}</em></h1>
            <p className="mt-2 text-muted">Answers come only from stories Khabar collected in the last 72 hours, and each claim is cited.</p>
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            {SUGGESTIONS.map((s) => <button key={s} onClick={() => send(s)} className="glass glow-card rounded-full px-4 py-2 text-sm text-fg/85">{s}</button>)}
          </div>
        </div>
      )}
      <div className="flex-1 space-y-6 py-4" aria-live="polite" aria-busy={busy}>
        {msgs.map((m, i) => m.role === "user" ? (
          <div key={i} className="rise flex justify-end"><div className="max-w-[85%] rounded-3xl rounded-br-md bg-accent px-4 py-2.5 font-medium text-[var(--on-accent)]">{m.content}</div></div>
        ) : (
          <div key={i} className="rise space-y-3">
            <Rich text={m.content} cites={m.citations} />
            {!!m.citations?.length && (
              <div className="grid gap-2 sm:grid-cols-2">
                {m.citations.map((c) => (
                  <Link key={c.n} href={`/story/${c.id}`} className="glass glow-card rounded-2xl p-3.5 text-sm">
                    <span className="text-xs font-semibold text-accent">[{c.n}]</span> <span className="line-clamp-2 leading-snug">{c.headline}</span>
                    <div className="mt-1 truncate text-xs text-muted">{c.sources.join(", ")}</div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        ))}
        {busy && <div className="space-y-2"><div className="skeleton h-4 w-3/4" /><div className="skeleton h-4 w-2/3" /><div className="skeleton h-4 w-1/2" /></div>}
        <div ref={endRef} />
      </div>
      <form onSubmit={(e) => { e.preventDefault(); send(input); }} className="sticky bottom-4 mt-4">
        <div className="field glass-strong flex items-center gap-2 rounded-full p-1.5 pl-5 shadow-[0_20px_50px_-24px_rgba(0,0,0,.45)]">
          <label htmlFor="ask-input" className="sr-only">{t("askTheNews")}</label>
          <input id="ask-input" value={input} onChange={(e) => setInput(e.target.value)} placeholder={t("askPlaceholder")} autoComplete="off" className="h-10 min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted" autoFocus />
          <button disabled={busy || !input.trim()} className="state h-10 shrink-0 rounded-full bg-accent px-5 text-sm font-semibold text-[var(--on-accent)] transition hover:brightness-110 active:scale-[.97] disabled:opacity-40">{t("ask")}</button>
        </div>
      </form>
    </div>
  );
}
