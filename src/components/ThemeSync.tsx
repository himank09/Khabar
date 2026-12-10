"use client";
import { useEffect } from "react";
import { theme } from "@/lib/theme";

/** Pushes a category's colours into the root CSS variables, so the liquid background and accents flow to the new section. */
export function applyTheme(cat?: string | null) {
  const t = theme(cat);
  const s = document.documentElement.style;
  s.setProperty("--c-a", t.a);
  s.setProperty("--c-b", t.b);
  s.setProperty("--c-ink", t.ink);
}

export function ThemeSync({ cat }: { cat?: string | null }) {
  useEffect(() => { applyTheme(cat); }, [cat]);
  return null;
}
