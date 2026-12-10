import { theme } from "@/lib/theme";

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/**
 * Deterministic generative cover for stories without a photo: a category-coloured gradient mesh,
 * soft orbs, a big category glyph and the story's key word typeset large. Same story → same art.
 */
export function CoverArt({ id, category, word, label: alt, className = "" }: { id: number; category: string; word?: string | null; label?: string; className?: string }) {
  const t = theme(category);
  const h = hash(`${id}:${category}`);
  const r = (n: number, min: number, max: number) => min + (((h >> n) & 255) / 255) * (max - min);
  const gid = `g${id}`;
  const label = (word || category).split(/[,|]/)[0].trim().slice(0, 18);
  const size = label.length > 12 ? 44 : label.length > 8 ? 56 : 72;
  return (
    <svg viewBox="0 0 400 240" preserveAspectRatio="xMinYMax slice" className={className} {...(alt ? { role: "img", "aria-label": alt } : { "aria-hidden": true })}>
      <defs>
        <radialGradient id={`${gid}a`} cx={`${r(0, 10, 50)}%`} cy={`${r(4, 10, 60)}%`} r="75%">
          <stop offset="0" style={{ stopColor: t.a }} stopOpacity=".55" />
          <stop offset="1" style={{ stopColor: t.a }} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${gid}b`} cx={`${r(8, 55, 95)}%`} cy={`${r(12, 40, 95)}%`} r="70%">
          <stop offset="0" stopColor="#f3efe6" stopOpacity=".12" />
          <stop offset="1" style={{ stopColor: t.b }} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${gid}t`} x1="0" x2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".95" />
          <stop offset="1" stopColor="#fff" stopOpacity=".6" />
        </linearGradient>
        <pattern id={`${gid}p`} width="14" height="14" patternUnits="userSpaceOnUse" patternTransform={`rotate(${r(16, 0, 90)})`}>
          <path d="M0 7h14" stroke="#fff" strokeOpacity=".05" strokeWidth="1" />
        </pattern>
      </defs>
      <rect width="400" height="240" fill="#141210" />
      <rect width="400" height="240" fill={`url(#${gid}a)`} />
      <rect width="400" height="240" fill={`url(#${gid}b)`} />
      <rect width="400" height="240" fill={`url(#${gid}p)`} />
      <circle cx={r(20, 240, 380)} cy={r(24, 20, 120)} r={r(28, 30, 70)} fill="#fff" fillOpacity=".06" />
      <text x="380" y="84" textAnchor="end" fontSize="92" fill="#fff" fillOpacity=".12" fontFamily="var(--font-display), Georgia, serif">{t.glyph}</text>
      <text x="22" y="214" fontSize={size} fontStyle="italic" fill={`url(#${gid}t)`} fontFamily="var(--font-display), Georgia, serif" letterSpacing="-1">{label}</text>
      <text x="24" y="226" fontSize="0" fill="#fff" fillOpacity=".7" fontFamily="var(--font-geist-mono), monospace" letterSpacing="2">{category.toUpperCase()} · KHABAR</text>
    </svg>
  );
}
