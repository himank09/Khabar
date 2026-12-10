/** One calm palette for every section: the section changes the label and glyph, never the colour. */
export interface CatTheme { a: string; b: string; ink: string; glyph: string; label: string }

// Colours come from the active palette (CSS variables), so every theme option recolours sections too.
const MONO = { a: "var(--c-a)", b: "var(--c-b)", ink: "var(--c-ink)" };

export const CAT: Record<string, CatTheme> = {
  India: { ...MONO, glyph: "◉", label: "India now" },
  World: { ...MONO, glyph: "◍", label: "Around the world" },
  Politics: { ...MONO, glyph: "◆", label: "Power & politics" },
  Business: { ...MONO, glyph: "₹", label: "Markets & money" },
  Tech: { ...MONO, glyph: "⌘", label: "Tech & AI" },
  Sports: { ...MONO, glyph: "◎", label: "Game on" },
  Entertainment: { ...MONO, glyph: "✦", label: "Screen & culture" },
  Science: { ...MONO, glyph: "✳", label: "Science & space" },
  Health: { ...MONO, glyph: "✚", label: "Health" },
  General: { ...MONO, glyph: "●", label: "Top" },
};

export function theme(cat?: string | null): CatTheme {
  return (cat && CAT[cat]) || CAT.General;
}

/** CSS custom properties for a category, to drop into style={...}. */
export function themeVars(_cat?: string | null): React.CSSProperties {
  return {};
}

export const RAIL_ORDER = ["India", "World", "Business", "Politics", "Tech", "Sports", "Entertainment", "Science", "Health"];
