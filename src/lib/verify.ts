export type VerifyLevel = "confirmed" | "developing" | "unverified";

export interface VerifyInput { source_count: number; x_count: number; social_count: number; credibility: number }

export function verification(c: VerifyInput): { level: VerifyLevel; label: string; detail: string; onlyOnX: boolean; score: number } {
  const onlyOnX = c.source_count === 0 && c.x_count > 0;
  const onlySocial = c.source_count === 0;
  // credibility = sum of the top-5 distinct outlets' credibility (each 0..1)
  const score = Math.min(1, c.credibility / 3);
  if (onlySocial) {
    return { level: "unverified", label: onlyOnX ? "Only on X" : "Unverified", detail: onlyOnX ? "Posted on X but not yet reported by any news outlet we track." : "Seen on community sites only; no newsroom has reported it yet.", onlyOnX, score: 0.1 };
  }
  if (c.source_count >= 3 && c.credibility >= 2.3) return { level: "confirmed", label: "Confirmed", detail: `Independently reported by ${c.source_count} outlets.`, onlyOnX, score };
  if (c.source_count >= 2 && c.credibility >= 1.85) return { level: "confirmed", label: "Confirmed", detail: `Reported by ${c.source_count} outlets including a top-tier newsroom.`, onlyOnX, score };
  if (c.source_count >= 2) return { level: "developing", label: "Developing", detail: `Reported by ${c.source_count} outlets; awaiting wider confirmation.`, onlyOnX, score };
  return { level: "unverified", label: "Single source", detail: "Only one outlet has reported this so far.", onlyOnX, score: Math.min(score, 0.33) };
}
