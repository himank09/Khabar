"use client";
import { createContext, useContext, useMemo } from "react";
import { EN, makeT, type Dict, type Lang, LANGS } from "@/lib/i18n";

const Ctx = createContext<{ lang: Lang; dict: Dict }>({ lang: LANGS[0], dict: EN });

export function I18nProvider({ lang, dict, children }: { lang: Lang; dict: Dict; children: React.ReactNode }) {
  const v = useMemo(() => ({ lang, dict }), [lang, dict]);
  return <Ctx.Provider value={v}>{children}</Ctx.Provider>;
}

export function useLang() {
  return useContext(Ctx).lang;
}

export function useT() {
  const { dict } = useContext(Ctx);
  return useMemo(() => makeT(dict), [dict]);
}

/** Saves the choice in a cookie (for server rendering) and localStorage, then reloads in the new language. */
export function setLanguage(code: string) {
  document.cookie = `kh_lang=${code}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
  try { localStorage.setItem("kh_lang", code); } catch {}
  location.reload();
}
