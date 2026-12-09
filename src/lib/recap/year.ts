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

/**
 * The recap covers January to November. It comes out in December, so a month
 * that is only partly over would read as a slow month.
 */
export const RECAP_LAST_MONTH = 11;

/** "yyyy-MM-dd" of the last day the recap covers */
export function recapLastDay(year: number) {
  return new Date(Date.UTC(year, RECAP_LAST_MONTH, 0)).toISOString().slice(0, 10);
}

/** The order dates the recap reads, as a half-open UTC range */
export function recapRange(year: number) {
  return {
    start: new Date(Date.UTC(year, 0, 1)),
    end: new Date(Date.UTC(year, RECAP_LAST_MONTH, 1)),
  };
}
