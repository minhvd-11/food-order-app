// Order days are keyed as midnight UTC (what startOfDay() gives on the UTC prod server);
// these helpers compute them in UTC so other time zones (e.g. UTC+7 dev) hit the same rows.

// Midnight UTC of the given instant's UTC calendar day
export function orderDay(value: Date | string | number = new Date()) {
  const date = new Date(value);
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
  );
}

// Half-open [start, end) range of a calendar year, matching the day keys above
export function orderYearRange(year: number) {
  return {
    start: new Date(Date.UTC(year, 0, 1)),
    end: new Date(Date.UTC(year + 1, 0, 1)),
  };
}

// "yyyy-MM-dd" of a day key, read in UTC so the server's time zone never shifts it
export function orderDateKey(value: Date | string | number) {
  return new Date(value).toISOString().slice(0, 10);
}

// First and last moment of a "yyyy-MM" month, matching the day keys above
export function orderMonthRange(month: string) {
  const [year, monthNumber] = month.split("-").map(Number);
  return {
    start: new Date(Date.UTC(year, monthNumber - 1, 1)),
    end: new Date(Date.UTC(year, monthNumber, 0, 23, 59, 59)),
  };
}
