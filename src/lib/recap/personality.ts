import type { PersonalityId } from "@/types/recap";

// Measures of one user's year that the personality rules look at
export interface PersonalityMeasures {
  orderDays: number;
  share40k: number; // share of orders at 40k
  share35kOrMore: number; // share of orders at 35k or 40k
  favoriteShare: number | null; // #1 food ÷ food selections
  variety: number | null; // unique foods ÷ food selections
  consistency: number | null; // order days ÷ service days since the first order
  openingDays: number; // days the user placed the day's first order
}

// Calibrated on the 2026 data (docs/daily-lunch-wrapped-2026-plan.md, 6.06).
// Change them there first, then here.
export const PERSONALITY_THRESHOLDS = {
  ngapMomShare40k: 0.3,
  deuNhuVatTranhMinDays: 30,
  deuNhuVatTranhConsistency: 0.55,
  nguoiMoHangOpeningDays: 8,
  hoiAnNoShare35kOrMore: 0.6,
  chungThuyFavoriteShare: 0.12,
  nhaThamHiemMinDays: 20,
  nhaThamHiemVariety: 0.5,
} as const;

const t = PERSONALITY_THRESHOLDS;

// Checked in this order; the first match wins
const RULES: { id: PersonalityId; matches: (m: PersonalityMeasures) => boolean }[] = [
  { id: "ngap-mom", matches: (m) => m.share40k >= t.ngapMomShare40k },
  {
    id: "deu-nhu-vat-tranh",
    matches: (m) =>
      m.orderDays >= t.deuNhuVatTranhMinDays &&
      (m.consistency ?? 0) >= t.deuNhuVatTranhConsistency,
  },
  {
    id: "nguoi-mo-hang",
    matches: (m) => m.openingDays >= t.nguoiMoHangOpeningDays,
  },
  {
    id: "hoi-an-no",
    matches: (m) => m.share35kOrMore >= t.hoiAnNoShare35kOrMore,
  },
  {
    id: "chung-thuy",
    matches: (m) => (m.favoriteShare ?? 0) >= t.chungThuyFavoriteShare,
  },
  {
    id: "nha-tham-hiem",
    matches: (m) =>
      m.orderDays >= t.nhaThamHiemMinDays &&
      (m.variety ?? 0) >= t.nhaThamHiemVariety,
  },
];

/** The personality for a user with enough history; callers skip sparse users */
export function pickPersonality(measures: PersonalityMeasures): PersonalityId {
  return RULES.find((rule) => rule.matches(measures))?.id ?? "can-bang";
}
