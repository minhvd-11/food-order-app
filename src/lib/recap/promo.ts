import { vietnamDateKey } from "./time";

// When the navbar link and the home banner advertise the recap (Vietnam dates)
export const RECAP_PROMO = {
  year: 2026,
  from: "2026-12-01",
  until: "2027-01-31",
} as const;

export const RECAP_PATH = `/recap/${RECAP_PROMO.year}`;

export function isRecapPromoActive(now: Date = new Date()) {
  const today = vietnamDateKey(now);
  return today >= RECAP_PROMO.from && today <= RECAP_PROMO.until;
}
