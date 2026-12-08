// Earlier years are left out: 2025 started in August, and its orders before
// 2025-11-26 carry the default price rather than the one people chose.
export const FIRST_RECAP_YEAR = 2026;

/** The recap year in a route param, or null when there is no recap for it */
export function parseRecapYear(param: string, today: string): number | null {
  if (!/^\d{4}$/.test(param)) return null;

  const year = Number(param);
  const currentYear = Number(today.slice(0, 4));
  return year >= FIRST_RECAP_YEAR && year <= currentYear ? year : null;
}
