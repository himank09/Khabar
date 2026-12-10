/** One colour identity per section, used for chips, rails, glows, cover art and the liquid background. */
export interface CatTheme { a: string; b: string; ink: string; glyph: string; label: string }

export const CAT: Record<string, CatTheme> = {
  India: { a: "#ff9933", b: "#ff5e3a", ink: "#ffb870", glyph: "◉", label: "India now" },
  World: { a: "#3b6cff", b: "#22d3ee", ink: "#8fb0ff", glyph: "◍", label: "Around the world" },
  Politics: { a: "#ff3b5c", b: "#b5179e", ink: "#ff8aa0", glyph: "◆", label: "Power & politics" },
  Business: { a: "#10b981", b: "#a3e635", ink: "#6ee7b7", glyph: "₹", label: "Markets & money" },
  Tech: { a: "#8b5cf6", b: "#22d3ee", ink: "#c4b5fd", glyph: "⌘", label: "Tech & AI" },
  Sports: { a: "#e11d48", b: "#c6ff3d", ink: "#d9ff7a", glyph: "◎", label: "Game on" },
  Entertainment: { a: "#ff2ea6", b: "#ffcb00", ink: "#ff9ad5", glyph: "✦", label: "Screen & culture" },
  Science: { a: "#14b8a6", b: "#6366f1", ink: "#5eead4", glyph: "✳", label: "Science & space" },
  Health: { a: "#84cc16", b: "#14b8a6", ink: "#bef264", glyph: "✚", label: "Health" },
  General: { a: "#c6ff3d", b: "#22d3ee", ink: "#d9ff7a", glyph: "●", label: "Top" },
};

export function theme(cat?: string | null): CatTheme {
  return (cat && CAT[cat]) || CAT.General;
}

/** CSS custom properties for a category, to drop into style={...}. */
export function themeVars(cat?: string | null): React.CSSProperties {
  const t = theme(cat);
  return { "--c-a": t.a, "--c-b": t.b, "--c-ink": t.ink } as React.CSSProperties;
}

export const RAIL_ORDER = ["India", "World", "Business", "Politics", "Tech", "Sports", "Entertainment", "Science", "Health"];
