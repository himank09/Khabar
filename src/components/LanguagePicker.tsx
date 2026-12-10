"use client";
import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState, useTransition } from "react";
import { LANGS, type Lang } from "@/lib/i18n";
import { saveLanguage, useLang, useT } from "./I18n";

/**
 * Command-palette style language picker: type to filter by English or native name, arrow keys + Enter,
 * recent languages first, then Indian and world languages. Switching re-renders in place (no full reload).
 */
export function LanguagePicker({ compact = false, className = "inline-flex" }: { compact?: boolean; className?: string }) {
  const t = useT();
  const lang = useLang();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const [recent, setRecent] = useState<string[]>([]);
  const [pending, start] = useTransition();
  const dlg = useRef<HTMLDialogElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const uid = useId();

  useEffect(() => {
    const d = dlg.current;
    if (!d) return;
    if (open && !d.open) { d.showModal(); try { setRecent(JSON.parse(localStorage.getItem("kh_lang_recent") || "[]")); } catch {} }
    if (!open && d.open) d.close();
  }, [open]);

  const items = useMemo(() => {
    const n = q.trim().toLowerCase();
    const match = (l: Lang) => !n || l.name.toLowerCase().includes(n) || l.native.toLowerCase().includes(n) || l.code.toLowerCase() === n;
    const rec = n ? [] : recent.map((c) => LANGS.find((l) => l.code === c)).filter((l): l is Lang => Boolean(l));
    const groups: [string, Lang[]][] = [
      [t("recent"), rec],
      [t("indianLangs"), LANGS.filter((l) => l.group === "india" && match(l) && !rec.includes(l))],
      [t("worldLangs"), LANGS.filter((l) => l.group === "world" && match(l) && !rec.includes(l))],
    ];
    return groups.filter(([, l]) => l.length);
  }, [q, recent, t]);
  const flat = items.flatMap(([, l]) => l);

  function pick(l: Lang) {
    setOpen(false);
    if (l.code === lang.code) return;
    saveLanguage(l.code);
    start(() => router.refresh());
  }

  function onKey(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(flat.length - 1, a + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
    else if (e.key === "Enter") { e.preventDefault(); if (flat[active]) pick(flat[active]); }
  }
  useEffect(() => { list.current?.querySelector(`[data-i="${active}"]`)?.scrollIntoView({ block: "nearest" }); }, [active]);

  let i = -1;
  return (
    <>
      <button type="button" onClick={() => { setQ(""); setActive(0); setOpen(true); }} aria-haspopup="dialog"
        className={`morph state h-10 items-center gap-2 bg-[var(--s2)] px-3.5 text-sm text-fg/90 ${className}`}>
        <span aria-hidden className="text-muted">文</span>
        <span className="sr-only">{t("language")}: </span>
        <span className={compact ? "sr-only" : "max-w-[9rem] truncate"}>{lang.native}</span>
        {pending && <span aria-hidden className="h-3 w-3 animate-spin rounded-full border-2 border-accent border-t-transparent" />}
      </button>
      <dialog ref={dlg} data-lenis-prevent onClose={() => setOpen(false)} onClick={(e) => e.target === dlg.current && setOpen(false)} aria-label={t("language")}
        className="m-auto mt-[10vh] w-[min(92vw,520px)] overflow-hidden rounded-[28px] bg-[var(--s2)] p-0 text-fg shadow-2xl backdrop:bg-black/60">
        <div className="border-b border-line p-3">
          <label htmlFor={`${uid}q`} className="sr-only">{t("searchLanguages")}</label>
          <input id={`${uid}q`} autoFocus value={q} onChange={(e) => { setQ(e.target.value); setActive(0); }} onKeyDown={onKey}
            placeholder={t("searchLanguages")} autoComplete="off" role="combobox" aria-expanded="true" aria-controls={`${uid}list`}
            aria-activedescendant={flat[active] ? `${uid}${flat[active].code}` : undefined}
            className="h-12 w-full rounded-2xl bg-white/5 px-4 text-base outline-none placeholder:text-muted focus:bg-white/[.07]" />
        </div>
        <ul id={`${uid}list`} ref={list} role="listbox" aria-label={t("language")} className="max-h-[60vh] overflow-y-auto overscroll-contain p-2">
          {items.map(([g, ls]) => (
            <li key={g} role="presentation">
              <p className="px-3 pb-1 pt-3 font-mono text-[10px] uppercase tracking-[.2em] text-muted">{g}</p>
              <ul role="presentation">
                {ls.map((l) => {
                  i++;
                  const on = i === active;
                  const idx = i;
                  return (
                    <li key={l.code} id={`${uid}${l.code}`} role="option" aria-selected={on} data-i={idx}
                      onMouseEnter={() => setActive(idx)} onClick={() => pick(l)}
                      className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2.5 transition-colors ${on ? "bg-accent/15" : ""}`}>
                      <span lang={l.code} dir={l.dir} className="text-[15px]">{l.native}</span>
                      <span className="flex items-center gap-2 text-xs text-muted">{l.name}{l.code === lang.code && <span className="text-accent">✓</span>}</span>
                    </li>
                  );
                })}
              </ul>
            </li>
          ))}
          {!flat.length && <li className="px-3 py-6 text-center text-sm text-muted">{t("noLanguages")}</li>}
        </ul>
      </dialog>
    </>
  );
}
