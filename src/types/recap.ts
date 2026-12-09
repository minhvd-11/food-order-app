// Daily Lunch Wrapped: the rows the recap is computed from, and the result.
// Dates are "yyyy-MM-dd" keys (see src/lib/orderDate.ts); times of day are
// minutes after midnight in Vietnam time.

export type PriceTier = "10k" | "30k" | "35k" | "40k" | "other";

export type PersonalityId =
  | "ngap-mom"
  | "deu-nhu-vat-tranh"
  | "nguoi-mo-hang"
  | "hoi-an-no"
  | "chung-thuy"
  | "nha-tham-hiem"
  | "can-bang";

/** One of the user's orders, as loaded from the database */
export interface RecapOrderInput {
  date: Date; // order day key (midnight UTC)
  createdAt: Date; // when it was placed
  price: number;
  foodNames: string[];
}

/** Everything the calculation needs; built by getAnnualRecap */
export interface RecapInput {
  year: number;
  today: string; // Vietnam date key
  orders: RecapOrderInput[];
  /** Days anyone ordered in the year, any order */
  serviceDays: string[];
  /** Order-day count of every user active in the year, this user included */
  teamOrderDays: number[];
  /** Selections per Food row across all users in the year */
  teamFoodCounts: { name: string; count: number }[];
  /** Days on which this user placed the first order of the day */
  openingDays: number;
}

export interface RankedFood {
  name: string; // most common spelling
  count: number;
}

export interface MonthStat {
  month: number; // 1 to meta.lastMonth
  orderDays: number;
  orders: number;
  value: number;
  uniqueFoods: number;
  isFuture: boolean;
}

export interface WeekdayStat {
  weekday: number; // ISO: 1 = Monday … 7 = Sunday
  orderDays: number;
}

export interface Streak {
  length: number;
  start: string;
  end: string;
}

export type RecapAward =
  | { kind: "topFood"; name: string; count: number }
  | { kind: "activeMonth"; months: number[]; orderDays: number }
  | { kind: "weekday"; weekdays: number[]; orderDays: number }
  | { kind: "streak"; streak: Streak }
  | { kind: "diverseMonth"; months: number[]; uniqueFoods: number }
  | { kind: "earliestOrder"; minutes: number; date: string }
  | { kind: "opening"; days: number };

export interface RecapData {
  meta: {
    year: number;
    /** The recap covers January to this month (RECAP_LAST_MONTH) */
    lastMonth: number;
    /** The last day counted: today while the period runs, else its last day */
    asOfDate: string;
    /** Every month the recap covers is over */
    isComplete: boolean;
    isSparse: boolean;
  };
  totals: {
    orders: number;
    orderDays: number;
    orderValue: number;
    averageOrderValue: number | null;
    foodSelections: number;
    uniqueFoods: number;
  };
  priceTiers: Record<PriceTier, number>;
  /** Every food the user picked, ranked; the podium is the first three */
  topFoods: RankedFood[];
  favoriteFoodShare: number | null;
  months: MonthStat[];
  mostActiveMonths: number[];
  highestValueMonths: number[];
  weekdays: WeekdayStat[];
  mostCommonWeekdays: number[];
  longestStreak: Streak | null;
  /** Service days up to today, for the heatmap */
  serviceDays: string[];
  /** Days the user ordered → orders and value that day */
  dailyActivity: Record<string, { orders: number; value: number }>;
  orderTime: {
    medianMinutes: number | null;
    earliestMinutes: number | null;
    earliestDate: string | null;
  };
  openingDays: number;
  consistency: number | null;
  personality: PersonalityId | null;
  awards: RecapAward[];
  team: {
    activeUsers: number;
    percentile: number | null;
    favoriteFoods: RankedFood[];
    favoriteInUserTop3: boolean;
  };
}

/**
 * A wish as the wall shows it. Wishes are public to everyone who opens the
 * recap by design, so this carries the author's name and avatar, but never
 * their user ID or email.
 */
export interface WishView {
  id: string;
  message: string;
  name: string;
  /** Only set for hosts the wall can load (see wallAvatarUrl) */
  avatarUrl: string | null;
  /** Written by the person viewing the page */
  mine: boolean;
}
