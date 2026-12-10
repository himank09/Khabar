"use client";
import { useEffect } from "react";
import { theme } from "@/lib/theme";

/** Pushes a category's colours into the root CSS variables, so the liquid background and accents flow to the new section. */
export function applyTheme(cat?: string | null) {
  void theme(cat);
  // Section colours now come from the palette itself; clear any value an older build set inline.
  const s = document.documentElement.style;
  s.removeProperty("--c-a");
  s.removeProperty("--c-b");
  s.removeProperty("--c-ink");
}

export function ThemeSync({ cat }: { cat?: string | null }) {
  useEffect(() => { applyTheme(cat); }, [cat]);
  return null;
}
