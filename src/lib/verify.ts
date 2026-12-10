import type { TrustLabel, TrustResult } from "./trust/engine";
import { LABEL_TEXT } from "./trust/labels";

/** UI colour bucket. "false" covers Likely false / False / Disputed. */
export type VerifyLevel = "confirmed" | "developing" | "unverified" | "false";

export interface VerifyInput { source_count: number; x_count: number; social_count: number; credibility: number; trust?: TrustResult | null }

const BUCKET: Record<TrustLabel, VerifyLevel> = {
  verified: "confirmed", likely_true: "confirmed", developing: "developing", unverified: "unverified",
  disputed: "false", likely_false: "false", false: "false",
};

export function verification(c: VerifyInput): { level: VerifyLevel; label: string; detail: string; onlyOnX: boolean; score: number; trustLabel?: TrustLabel } {
  const onlyOnX = c.source_count === 0 && c.x_count > 0;
  if (c.trust) {
    return { level: BUCKET[c.trust.label], label: onlyOnX && c.trust.label === "developing" ? "Only on X" : LABEL_TEXT[c.trust.label], detail: c.trust.headline, onlyOnX, score: c.trust.score / 100, trustLabel: c.trust.label };
  }
  // Fallback before the trust engine has scored a story
  const score = Math.min(1, c.credibility / 3);
  if (c.source_count === 0) {
    return { level: "unverified", label: onlyOnX ? "Only on X" : "Unverified", detail: onlyOnX ? "Posted on X but not yet reported by any news outlet we track." : "Seen on community sites only; no newsroom has reported it yet.", onlyOnX, score: 0.1 };
  }
  if (c.source_count >= 3 && c.credibility >= 2.3) return { level: "confirmed", label: "Verified", detail: `Independently reported by ${c.source_count} outlets.`, onlyOnX, score };
  if (c.source_count >= 2) return { level: "developing", label: "Developing", detail: `Reported by ${c.source_count} outlets; awaiting wider confirmation.`, onlyOnX, score };
  return { level: "unverified", label: "Single source", detail: "Only one outlet has reported this so far.", onlyOnX, score: Math.min(score, 0.33) };
}
