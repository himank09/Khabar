import type { TrustLabel } from "./engine";
export const LABEL_TEXT: Record<TrustLabel, string> = {
  verified: "Verified", likely_true: "Likely true", developing: "Developing", unverified: "Unverified",
  disputed: "Disputed", likely_false: "Likely false", false: "False",
};
