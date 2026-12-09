# Daily Lunch Wrapped 2026 — Implementation Plan

> **Document type:** Product + Engineering Handoff
> **Audience:** AI coding agent implementing the feature
> **Project:** Daily Lunch (`food-order-app`)
> **Target route:** `/recap/[year]`, launched as `/recap/2026`
> **Status:** Rev 3. Checked against the codebase and the live data on 2026-12-08. Product decisions are locked (Section 0) and Phase 0 is complete (Section 3.6). Phase 1 is complete (2026-12-08). Phase 2 is complete and checked by the admin (2026-12-08). Phase 3 is complete (2026-12-08). Phase 4 is complete (2026-12-08). Phase 5 QA is done except the admin's manual checks; the personality re-run on the complete January–November data is done (2026-12-09, no change); release notes are in `docs/recap-2026-release-notes.md`. Since 2026-12-09 the recap covers January to November only (see "Addition: feedback round").

---

## 0. Locked decisions (2026-12-08)

| # | Topic | Decision |
| --- | --- | --- |
| D1 | Who can view | Signed-in users only, and only their own recap. Identity always comes from the Supabase server session. No public or shareable recap in MVP. |
| D2 | Streak | Longest run of consecutive **service days**: days on which at least one person ordered. Weekends, public holidays and Tết do not break a streak. Skipping a service day does. |
| D3 | Team comparison | Included in MVP, **anonymous aggregates only**: the user's percentile among active users, and the team's most-ordered food. Never show another person's name, ID or orders. |
| D4 | Entry points | A "Recap 2026" link in the navbar and a banner on the home page, both shown only during a promo window (default: launch until 2027-01-31). No account-page card and no Google Chat DM in MVP. |
| D5 | Charts | No Recharts. The 12-month bars and the heatmap are built with Tailwind + `motion`, which is already installed. |
| D6 | Tests | Add Vitest as a dev dependency for unit tests of pure functions. No database-backed integration tests: there is no test database (see 3.4). |
| D7 | Language | UI copy is Vietnamese. The title stays "Daily Lunch Wrapped 2026". |
| D8 | Theme | The recap works in both light and dark theme (the app uses `next-themes`). |
| D9 | Valid years | `/recap/[year]` accepts 2026 up to the current year in `Asia/Ho_Chi_Minh`; anything else returns `notFound()`. 2025 is excluded: the first order is from 2025-08-04, and every order before 2025-11-26 carries the default 30,000 rather than a chosen price. |
| D10 | Period covered | *Changed 2026-12-09:* the recap covers 1 January to 30 November (`RECAP_LAST_MONTH` in `src/lib/recap/year.ts`), so December, still running at release, does not read as a slow month. The cover always shows "Số liệu từ 01/01 đến dd/MM/yyyy". Before 30 November ends, the period is in progress and the date is today. |
| D11 | Guest profiles | Ship an admin-only **guest linking tool** (Section 8.5). A guest signs in with Google once; the admin then moves the guest row's orders to that account and deletes the guest row. Every link is a deliberate admin action, confirmed in the UI. The recap itself never merges rows. |

## 1. Product vision

A personalized, story-driven annual recap for each Daily Lunch user, closer to Spotify Wrapped than to an admin dashboard: the user scrolls through a sequence of visual sections and discovers facts about their year of lunch orders.

It should match Daily Lunch's friendly, playful identity (warm cream background, red brand color, hand-drawn "sketchy" accents with the Patrick Hand font) while using bold typography, colorful graphics and clear data visualizations.

The calculation layer is year-parameterized; 2026 is not hardcoded into the logic.

## 2. Goals and success criteria

1. Give each signed-in user a fun, personalized summary of their year.
2. Every number is accurate and traceable to a rule in Section 7.
3. It feels like a visual story, not a report.
4. Mobile first, responsive on desktop, works in light and dark theme.
5. A user only ever sees their own personal data; team figures are anonymous aggregates.
6. The calculation layer can be reused for future years.

Success criteria:

- A signed-in user can open `/recap/2026` and see their own recap.
- Empty or sparse data never produces broken charts, misleading awards or blank sections.
- The page scrolls naturally and respects `prefers-reduced-motion`.
- Nothing in the URL, query string or request body can select whose recap is shown.

## 3. Verified project context (audit of 2026-12-08)

Sections 3.1–3.5 come from reading the code and 3.6 from read-only queries on the live data. The agent must still re-check the code facts before relying on them.

### 3.1 Stack and reusable pieces

- Next.js 15 App Router, React 19, TypeScript, Tailwind CSS v4, shadcn-style components in `src/components/ui`.
- Prisma 7 with `@prisma/adapter-pg`. The client is generated into `src/generated/prisma`; import the shared `prisma` from `src/lib/prisma.ts`.
- Supabase Auth (Google OAuth and email/password). Server client: `createClient()` in `src/lib/supabase/server.ts`.
- `motion` (import from `motion/react`, already used in `BackgroundDecorations.tsx`). `framer-motion` is also installed; do not use it in new code.
- `date-fns`, `date-fns-tz`, `lucide-react`, `next-themes`, `sonner`.
- **Not installed:** Recharts, any test framework.
- Reuse:
  - `Avatar` in `src/app/account/avatar.tsx` (photo, or initial-letter fallback).
  - `PageBackground`, `StatTile`, `EmptyState`, `PageSkeleton` in `src/components/PageLayout.tsx`.
  - `SketchyButton` and the `font-hand` class.
  - `formatVnd` in `src/lib/utils.ts`.
  - Google avatar URLs are already allowed in `next.config.ts`.
- Reference pattern for a server page with auth: `src/app/account/page.tsx` (`auth.getUser()`, then `redirect("/login")`, then a Prisma lookup by `user.id`).

### 3.2 Data model

- `Food { id, name @unique, createdAt }`: no image and no category.
- `User { id, name, shortName @unique, email? @unique, avatarUrl?, createdAt }`.
- `Order { id, userId, createdAt, date, note?, price Int @default(30000) }`: `price` is NOT NULL. There is no unique constraint on `(userId, date)`.
- `OrderItem { id, orderId, foodId }`.
- `DayFood`, `OrderLock` and `ChatSubscriber` are not needed for the recap.

**This feature needs no schema change.**

### 3.3 How orders and users get written

- `POST /api/orders/create-order` is the only write path the UI uses, and it **does not require sign-in**. The person picks a name from a dropdown, or types a new one. The route looks the user up with `findFirst({ where: { name } })`. If there is none, it **creates a guest user with `id = shortName` and no email**.
- The order date is `orderDay()`, i.e. midnight UTC of the current UTC day. A second order by the same user on the same day is rejected by the API. Nothing in the database prevents it.
- Price comes from the tier the person selects, available since 2025-11-26:

  | Price | Tier label | Note |
  | --- | --- | --- |
  | 10,000 | Thuần Cơm | The order has **no `OrderItem` rows** |
  | 30,000 | Cơ bản | |
  | 35,000 | Hơi no | |
  | 40,000 | Ngập mồm | |

- `note` is free text. The client appends "Cơm 10k" or " suất 35000đ" for non-default tiers, and offers chips such as "thêm lạc", "nhiều cơm", "ít cơm", "thêm cà".
- `POST /api/orders/manage-orders` (admin re-create) drops price and note, which resets the price to 30,000. No UI calls it today.
- Google sign-in runs `syncUserWithPrisma`, which upserts by Supabase `user.id` and sets `shortName` to the email prefix on create. If another row already holds that `shortName` or that email, the create fails on the unique constraint, the error is only logged, and the signed-in person has **no Prisma profile** with their Supabase ID.

### 3.4 Environment constraints

- The local `.env` points at the **live production database**. Never call order write routes locally; they write real orders, and create-order also posts to Google Chat. Viewing the recap page locally is read-only and therefore safe.
- The live database is synced with `prisma db push`, not `migrate deploy`.
- After login the user always lands on `/`. `/auth/callback` already reads `?next=`, but the login page never passes it.

### 3.5 Privacy baseline

Order history is already readable without sign-in: the "Tra cứu đơn" page, `GET /api/orders/manage-orders?userId=…` and `GET /api/orders/orders?groupBy=user&value=…`. The recap must not widen this exposure. Locking down those existing endpoints is out of scope.

### 3.6 Data audit results (live database, 2026-12-08, year to date)

All queries ran in a read-only transaction and returned aggregates only.

| Check | Result | Consequence |
| --- | --- | --- |
| `Order.date` time of day | all 2,456 rows (530 in 2025, 1,926 in 2026) are `00:00:00` UTC | the UTC date-key rule (5.1) holds; no data fix needed |
| `date` vs UTC day of `createdAt` | equal for every 2026 row | no back-dated or admin-created orders |
| Duplicate `(userId, date)` in 2026 | 0 | order count = order days in practice |
| 2026 prices | 10k: 13, 30k: 1,342, 35k: 477, 40k: 94 | no other values; all 13 orders without items are 10k |
| Items per 2026 order | mostly 3 (1,055) or 4 (769) | favorite-food shares are naturally low (median 10%) |
| First order ever | 2025-08-04 | 2025 is partial, hence D9 |
| Service days in 2026 | 216, from 2026-01-05 to today, Monday–Friday only | streak over service days is meaningful (median longest streak 3, max 16) |
| Active users in 2026 | 62: 36 Google accounts, 26 non-Google rows | see the next three rows |
| Guest rows (`id = shortName`, no email) | 25 rows, 561 orders | together with the next-but-one row, 607 orders (31% of 2026) sit on non-Google rows, hence D11 |
| Guests matching a Google account | 0 by exact name or email prefix; 4 by looser matching (3 with no same-day overlap) | most guests have never signed in; linking needs them to sign in first |
| Non-UUID row **with** email | 1 row, 46 orders, `shortName` equals its email prefix | its owner's Google sign-in cannot create a profile (email taken); handled by the email fallback in 5.4 |
| Order days per active user | p25 5, median 15, p75 44, max 156; 38 users have ≥ 10 days (13 of them guests) | sparse threshold of 10 confirmed (5.8) |
| Food names ordered in 2026 | 459 raw → 342 after case/whitespace normalization → 338 if accents and punctuation are also stripped | normalize case and whitespace only (5.5) |
| Team favorite food | one dish leads with 478 of 6,511 selections and is the personal #1 for 17 of 38 regular users | section 03 shows a top-3 podium, not a single winner |
| Order time (Vietnam) | all orders between 09:00 and 11:59; per regular user the median order time is 10:34 (p10 10:20, p90 10:49) | an "early bird" rule based on clock time barely separates people; use "first order of the day" instead (6.06) |
| `OrderLock` table | exists | migration from S9.7 is applied |

## 4. Scope

### In scope (MVP)

- `/recap/[year]` for the signed-in user (D1, D9, D10).
- The eight story sections in Section 6, including anonymous team figures (D3).
- Navbar link and home-page banner during the promo window (D4).
- Login returns the user to the recap: support `?next=` on the login page (Section 8.4).
- Admin-only guest linking tool (D11, Section 8.5).
- Count-up, reveal and chart animations, with a reduced-motion fallback.
- Responsive mobile/desktop layout, light and dark theme.
- Loading, empty, sparse, no-profile and error states.
- Vitest unit tests for the calculation layer.

### Later (not in MVP)

- Download or share the recap as an image; public share links.
- Comparison with the previous year.
- Named leaderboards; an account-page card; a Google Chat DM announcement.
- Self-service linking, where the guest claims their own old name without an admin.
- AI-written commentary. If ever added, it must be optional and grounded only in computed statistics.

### Out of scope

- Payments, or editing, creating or deleting orders.
- Changing the order-submission flow or the existing order APIs.
- Schema changes, migrations, or bulk rewrites of historical data. The only data writes in this feature are the per-guest links an admin confirms in the linking tool.
- Fixing `syncUserWithPrisma` collisions for the account page.

## 5. Data rules

### 5.1 Order date convention

Verified in code and in the data (3.6).

- `Order.date` is a **date key**: midnight UTC of the calendar day (`orderDay()` in `src/lib/orderDate.ts`). Read the calendar day with UTC getters (`getUTCFullYear/Month/Date/Day`), or with `toISOString().slice(0, 10)`.
- Do **not** convert `Order.date` to `Asia/Ho_Chi_Minh`. Do not run date-fns `startOfDay`, `format` or `getDay` on it: those use the server's local zone, and local dev runs at UTC+7.
- The year is the half-open range `[Date.UTC(Y, 0, 1), Date.UTC(Y + 1, 0, 1))`.
- Add `orderYearRange(year)` and `orderDateKey(date) → "yyyy-MM-dd"` to `src/lib/orderDate.ts`. Do not create a second date utility. Leave `orderMonthRange` (inclusive `23:59:59` end) unchanged.
- Use `Asia/Ho_Chi_Minh` only for:
  - today's date (year validation, "Tính đến" label, promo window, which months are still in the future);
  - stats derived from `Order.createdAt`, a real timestamp (order time of day).
- Accepted quirk: an order placed between 00:00 and 07:00 Vietnam time is keyed to the previous day. This does not matter for lunch.
- Checked: no row has a time of day other than `00:00:00`, so no row was written at `17:00:00Z` by a dev server at UTC+7. Still, never trust a new write path without checking it the same way.
- `DayFood.date` uses a different key (`17:00:00Z`, i.e. Vietnam midnight). The recap does not use `DayFood`.

### 5.2 Price

- Sum `Order.price` directly. Every 2026 row carries the price chosen at order time, so no fallback is needed.
- Label the total **"Tổng giá trị đơn"**. Never write "đã thanh toán" or "đã chi", because there is no payment data.
- Tier counts are a stat of their own (`priceTierStats`): 10k / 30k / 35k / 40k. Any other value is counted as "Khác" and still included in totals.

### 5.3 Counting

- **Orders:** `Order` rows in the year.
- **Order days:** distinct `orderDateKey` values. Compute both counts (the audit found no duplicates, but the database does not forbid them). The UI shows order days, and shows the order count only when it differs.
- **Food selections:** `OrderItem` rows across the user's orders.
- **Unique foods:** distinct normalized food names (5.5).
- **10k "Thuần Cơm" orders** count as orders and order days and add to order value, but contribute **zero** food selections. Food shares are computed over food selections only.

### 5.4 Identity

Never take a `userId`, `shortName` or name from the URL, query or body. Resolve the profile from the session like this:

1. `prisma.user.findUnique({ where: { id: authUser.id } })`.
2. If that finds nothing **and** `authUser.email_confirmed_at` is set, `findUnique({ where: { email: authUser.email } })`. This covers the one legacy row whose ID is not a Supabase ID (3.6). The email comes from the verified session, so it is still session-derived identity. Never fall back to an unconfirmed email, and never match by name or `shortName`.
3. Otherwise show the no-profile state (Section 10). Never create a user from the recap page.

Then:

- The recap includes only orders whose `userId` equals the resolved profile's ID.
- Guest rows are never merged inside the recap query. A guest's history reaches their recap only after an admin links it (D11, 8.5).

### 5.4a Guest linking (D11)

- **Guest row:** an ID that is not a UUID and no email.
- **Target:** a row whose ID is a Supabase UUID and which has an email, i.e. a person who has signed in with Google.
- **Linking** moves every order of the guest row to the target, then deletes the guest row, in one transaction.
- **Same-day conflict:** the guest and the target both have an order on the same date. Linking is refused and the conflicting dates are listed. The admin resolves them by hand; the tool never picks one.
- **Not handled here:** the one non-UUID row with an email (3.6). The email fallback in 5.4 already covers it; do not re-key it.

### 5.4b Recap status of the 2026 data

| Group | Rows | With ≥ 10 order days | Recap at launch |
| --- | --- | --- | --- |
| Google accounts | 36 | 25 | yes |
| Non-UUID row with email | 1 | 1 | yes, via the email fallback |
| Guest rows | 25 | 12 | only after the person signs in and an admin links the row |

### 5.5 Food names

Food rows are created by exact name from parsed menus, so the same dish can exist under several spellings. Group food selections by a **normalized name**: Unicode NFC, trimmed, whitespace collapsed, case-insensitive (`vi` locale). Display the most frequent original spelling in the group. No fuzzy matching.

In the 2026 data this merges 459 names into 342. Also stripping accents and punctuation would merge only 4 more, and could merge different dishes, so do not do it.

### 5.6 Service days

A **service day** is a date with at least one order from anyone in the year, up to and including today. This is not personal data. Service days are used for:

- the streak (D2);
- the heatmap's "kitchen open" cells;
- the consistency share (order days ÷ service days).

### 5.7 Team aggregates (D3)

- Computed on the server. The client receives only final numbers and food names.
- **Population:** every `User` row with at least one order in the year, guest rows included. A person whose guest row is not yet linked counts twice; this shrinks as guests are linked.
- **`teamPercentile`:** the share of other active users with strictly fewer order days than this user, rounded down to a whole percent.
  - Shown only when the population is at least 5 and the user is not sparse.
  - At 50% or more, show "Bạn ăn đều hơn X% đồng nghiệp".
  - Below 50%, show a neutral line instead: "Bạn góp mặt N/M ngày bếp mở".
- **`teamFavoriteFoods`:** the most-selected normalized food name across all users in the year, with its count, plus whether it is in the user's top 3.
- **`openingDays`:** the number of service days on which this user placed the first order of the day (earliest `createdAt`). Compute it on the server; only the user's own count reaches the client.
- Never send per-user rows, IDs, names or other users' counts to the client. The one exception is the wish wall (see "Addition: wish wall"): a wish is shown with its author's name and avatar, which the author agrees to when posting.

### 5.8 Sparse data

A user is **sparse** with fewer than 10 order days in the year. When sparse:

- personality, awards and team percentile are hidden;
- the numbers, favorite food, timeline and heatmap still show.

Checked against the data: 38 of 62 active users in 2026 have at least 10 order days.

## 6. Story sections

Each section takes roughly one mobile viewport and uses its own composition: large typography, background treatments, food-related decoration. Avoid a stack of identical white cards. All copy is Vietnamese.

### 01. Mở màn: "Daily Lunch Wrapped 2026"

- Title, the user's display name, and `Avatar` (initial-letter fallback when there is no photo).
- A short intro line, plus a "Số liệu từ 01/01 đến dd/MM/yyyy" chip: the last day counted (30/11, or today while November runs).
- A scroll cue. A gentle entrance only; never block scrolling.

### 02. Một năm qua những con số

- **Số ngày ăn**, **Tổng giá trị đơn** (the most prominent), **Số món đã chọn**, **Số món khác nhau**.
- Show "Số đơn" only when it differs from order days.
- Count-up when the section enters view. Format numbers with `vi-VN`.

### 03. Món ruột

- A **top-3 podium** of foods by normalized name, each with its selection count. #1 is the largest and also shows its share of food selections.
- Why a podium: one dish is #1 for almost half of the regular users (3.6), so #2 and #3 are what makes the section personal.
- Ties keep the deterministic order from Section 7. If more foods tie for the last podium place, add "và N món khác".
- There are no food images. Use a styled name card or a generic food illustration.
- No food selections at all (only Thuần Cơm orders, for example): show a friendly message instead.

### 04. Hành trình 2026

- Title "Hành trình <year>". One bar of **order days per month**, January to November (11 bars).
- Highlight the most active month and, when it is different, the highest-value month.
- Months after today, while the period is in progress, are shown as "chưa tới" (dimmed and labeled), not as zero.
- Include a visually hidden list of all the values for screen readers.

### 05. Thói quen ăn trưa

- **Heatmap:** 11 small month calendars (January to November), 7 columns each, laid out 3 per row on mobile and 4 or 6 per row on desktop.
- Each day cell has one of three states:
  - not a service day: faint;
  - service day without an order: outlined;
  - ordered: filled. Shading by price tier is optional.
- Include a legend and accessible labels.
- Stats:
  - active days;
  - **longest streak** of service days (D2), with its start and end dates, labeled "Chuỗi đặt cơm dài nhất";
  - **most common weekday**, measured by order days (all ties listed);
  - **usual order time**: the median `createdAt` time of day in Vietnam time, e.g. "Bạn thường chốt món lúc 10:34".

### 06. Tính cách ăn trưa

One deterministic personality from structured data only. Rules are checked **in this priority order**; the first match wins.

The card starts face down ("Bấm để lật thẻ"); pressing it flips the card over to show the personality (`FlipReveal` in `src/components/recap/motion.tsx`).

| # | Personality | Rule | Users (sim.) |
| --- | --- | --- | --- |
| 1 | **Ngập mồm** | at least 30% of orders at 40k | 3 |
| 2 | **Đều như vắt tranh** | at least 30 order days, and order days ÷ service days since the user's first order of the year ≥ 55% | 5 |
| 3 | **Người mở hàng** | `openingDays` ≥ 8 | 3 |
| 4 | **Hội ăn no** | at least 60% of orders at 35k or 40k | 8 |
| 5 | **Chung thủy** | #1 food ≥ 12% of food selections | 3 |
| 6 | **Nhà thám hiểm** | at least 20 order days, and unique foods ÷ food selections ≥ 0.5 | 4 |
| — | **Cân bằng** | no rule matched | 12 |

- **Calibration:** the thresholds come from the 2026 data. "Users (sim.)" is how the 38 non-sparse users of 2026 (guest rows included) are assigned by these rules.
  - First run: data up to 2026-12-08.
  - **Final re-run, 2026-12-09,** on the complete recap period (1 January – 30 November, read-only):
    - 60 users with orders, 26 of them guest rows; 38 non-sparse, 13 of them guest rows;
    - exactly the same counts as the first run;
    - the largest group, "Cân bằng", is 12 of 38 (32%), under the 40% line;
    - thresholds unchanged.
- **Dropped rules:**
  - "Tín đồ Thuần Cơm": the highest 10k share is 9%.
  - "Chim sớm" by clock time: order times are too close together (3.6). It is replaced by "Người mở hàng".
- **Sparse users** get a neutral state instead: "Đang làm quen với khẩu vị của bạn".
- No rules based on guessing categories from food names.
- The re-run on the complete January–November data is done (see Calibration). If thresholds ever change, change this table first, then `PERSONALITY_THRESHOLDS`.

### 07. Giải thưởng

Personal awards, each hidden when its data is missing:

- most repeated food;
- most active month;
- most common weekday;
- longest streak;
- most diverse month (most unique foods);
- earliest order of the year (earliest `createdAt` time of day);
- "Mở hàng N lần": `openingDays`, shown when at least 1.

Team (D3), anonymous:

- percentile line (5.7);
- the team's favorite food, with "giống bạn!" when it is in the user's top 3.

The whole section is hidden for sparse users.

### 08. Hẹn gặp lại 2027

- One summary line built from computed facts.
- A designed on-page recap card: name, year, three headline numbers, personality.
- No link back to the order page (removed 2026-12-09); the wish wall follows.
- No share or download buttons until that feature exists.

## 7. Calculation definitions

All metrics live in pure, unit-tested functions; never compute them in JSX. Every "top" metric returns **all** tied entries in a deterministic order: by count descending, then earliest month or date, then name with `vi` collation. The UI decides how many to show. Use `null`, never `NaN`, when a ratio has a zero denominator.

| Metric | Definition |
| --- | --- |
| `meta` | `{ year, lastMonth, asOfDate, isComplete, isSparse }` |
| `totalOrders` | the user's orders with `date` in the year range |
| `totalOrderDays` | distinct `orderDateKey` |
| `totalOrderValue` | sum of `price` |
| `averageOrderValue` | `totalOrderValue / totalOrders`; `null` when there are no orders |
| `priceTierStats` | order count per tier: 10k, 30k, 35k, 40k, other |
| `totalFoodSelections` | count of `OrderItem` |
| `uniqueFoodCount` | distinct normalized food names |
| `topFoods` | all normalized names ranked by selection count, each with count and display name; the podium shows the first 3 |
| `favoriteFoodShare` | #1 food's count ÷ `totalFoodSelections`; `null` when 0 |
| `monthlyStats` | 12 entries `{ month, orderDays, orders, value, uniqueFoods, isFuture }` |
| `mostActiveMonths` | maximum `orderDays` (all ties) |
| `highestValueMonths` | maximum `value` (all ties) |
| `weekdayStats` | order days per ISO weekday, from UTC getters on the date key |
| `mostCommonWeekdays` | maximum of `weekdayStats` (all ties) |
| `serviceDays` | sorted distinct date keys with at least one order from anyone, up to today |
| `longestStreak` | `{ length, start, end }`: the longest run of the user's order days that are consecutive within `serviceDays`; ties go to the earliest run |
| `dailyActivity` | date key → `{ ordered, price }` for the whole year |
| `orderTimeStats` | median and earliest `createdAt` time of day in Vietnam time |
| `openingDays` | service days on which the user's order has the earliest `createdAt` of the day |
| `consistency` | order days ÷ service days from the user's first order day of the year up to today |
| `foodPersonality` | result of the Section 6.06 rules, or `null` when sparse |
| `personalAwards` | derived from the metrics above |
| `teamStats` | `{ activeUsers, percentile \| null, teamFavoriteFoods, teamFavoriteInUserTop3 }` |

## 8. Architecture

### 8.1 Files

Follow existing conventions. Suggested layout:

```text
src/
├── app/
│   ├── recap/[year]/
│   │   ├── layout.tsx        # year check outside the loading boundary (real 404)
│   │   ├── page.tsx          # Server Component: year check, auth, profile, data, render
│   │   ├── loading.tsx
│   │   └── error.tsx         # friendly error boundary
│   ├── admin/link-users/page.tsx      # D11 admin tool (8.5)
│   └── api/admin/link-users/route.ts  # GET preview, POST link
├── components/recap/         # one component per section; "use client" only where animated
├── lib/
│   ├── orderDate.ts          # + orderYearRange, orderDateKey
│   ├── guestLink.ts          # pure: isGuestRow, isLinkTarget, findSameDayConflicts
│   ├── prisma/guestLink.ts   # server: loadLinkCandidates, previewLink, linkGuest
│   └── recap/
│       ├── getAnnualRecap.ts       # server-only: Prisma queries → raw rows
│       ├── resolveProfile.ts       # session user → profile (5.4), lookups injected for tests
│       ├── calculateAnnualStats.ts # pure: rows → RecapData
│       ├── personality.ts          # pure: rules and thresholds
│       ├── foodName.ts             # pure: normalization
│       ├── promo.ts                # promo window check for navbar and banner
│       └── __tests__/*.test.ts
└── types/recap.ts
```

### 8.2 Data flow

1. **Year:** validate the `[year]` parameter (D9) and return `notFound()` if it is invalid. In Next 15, `params` is a Promise. The check runs in `layout.tsx`: the page streams behind `loading.tsx`, and a `notFound()` thrown there would arrive with status 200. The page repeats the check.
2. **Session:** `supabase.auth.getUser()`. Without a user, `redirect("/login?next=/recap/<year>")`. The middleware (`src/lib/supabase/middleware.ts`) does this redirect for a valid year, so it is a real 307; inside the streamed page it could only be a meta refresh. The page keeps its own check.
3. **Profile:** resolve it as in 5.4: by ID, then by confirmed email. Without one, render the no-profile state.
4. **Queries:** `getAnnualRecap(userId, year)` runs these in parallel:
   - the user's orders in the year range, selecting only `date`, `createdAt`, `price` and `items.food.name`;
   - one row per (user, day) in the year (`groupBy`). This gives every user's order-day count and the service days, server-side only;
   - food selection counts for the year across all users, grouped by food name (raw SQL with the year bounds passed as text and cast with `::timestamp`);
   - the number of service days on which this user's order was the earliest (`openingDays`), computed in SQL (for example with `distinct on (date) … order by date, "createdAt"`), so only one number comes back.
5. **Calculation:** `calculateAnnualStats(input)` returns the typed `RecapData`; `input` carries `year` and `today` (Vietnam date). It is pure: it takes `today` as an argument and never reads the clock.
6. **Render:** sections receive slices of `RecapData`. Only aggregates reach the client.

### 8.3 Security

- Identity only from the server session. No `userId` input anywhere.
- No service-role key and no database access from client code.
- The page reads cookies and is therefore dynamic. Do not wrap user-specific data in any shared cache.
- Log technical errors on the server only; the client gets a generic message.

### 8.4 Small changes outside the recap

- **Login `next`:**
  - `src/app/login/page.tsx` and `action.ts` read `next`; `safeNextPath` (`src/lib/safeNext.ts`) accepts it only when it starts with `/` but not `//` or `/\`.
  - Email login redirects there.
  - Google login keeps `redirectTo` unchanged and carries `next` in a short-lived httpOnly cookie (`login_next`, 10 minutes). A query string in `redirectTo` could fail the Supabase redirect allow-list. The callback reads `?next` first, then the cookie, checks it with `safeNextPath` and deletes the cookie.
  - The existing check in `src/app/auth/callback/route.ts`, which accepted `//host`, now uses `safeNextPath`.
- **Entry points (D4):**
  - a "Recap 2026" item with a `Sparkles` icon, first in the navbar links (desktop and mobile);
  - a banner under the hero title in `src/app/page.tsx`;
  - both show only while `isRecapPromoActive(now)` is true. The home page is prerendered at build time, so the check runs in the browser after hydration (`useRecapPromo`, `useSyncExternalStore` with a `false` server snapshot); this avoids a hydration mismatch;
  - both link to `/recap/2026`. Signed-out users go through login and come back.

### 8.5 Guest linking tool (D11)

#### Access

- Both the page and the API check the session and `isOrderAdmin(email)` from `src/lib/orderAdmin.ts`.
- Non-admins get `notFound()` on the page and 403 from the API.
- There is no navbar entry; the admin opens `/admin/link-users` directly.

#### Page

- **Left list, guest rows (5.4a):** name, `shortName`, order count, first and last order date.
- **Right list, link targets:** name, email, order count.
- The admin picks one of each. The page shows a preview (number of orders to move, same-day conflicts), then a confirm dialog that names both rows.

#### API

- `GET /api/admin/link-users?guestId=…&targetId=…` returns the preview: `{ ordersToMove, conflicts: string[] }`.
- `POST /api/admin/link-users` with `{ guestId, targetId }`, in one `prisma.$transaction`:
  1. Re-check that `guestId` is a guest row, `targetId` is a link target, and the two differ.
  2. Re-check for same-day conflicts. If there are any, return 409 with the dates and change nothing.
  3. `order.updateMany({ where: { userId: guestId }, data: { userId: targetId } })`.
  4. `user.delete({ where: { id: guestId } })`.
- **Audit trail:** log one JSON line on the server with the guest row's ID, name and `shortName`, the target ID, and the moved order IDs. A link can then be undone by hand if needed. Return the moved count.
- Keep the type checks and the conflict check in `src/lib/guestLink.ts` as pure functions, so they can be unit tested.

#### Effects to state in the UI

- After linking, the old guest name disappears from the order dropdown. The person orders under their Google name, which `OrderSelection` already preselects when they are signed in.
- Team figures stop counting that person twice.

#### How guests learn about it

- The recap's "no orders" state says: "Bạn từng đặt cơm bằng tên khác? Nhắn admin Daily Lunch để nối lịch sử vào tài khoản này."
- The admin can also contact known guests directly.

## 9. UI and animation

- **Tailwind** for layout and visuals.
- **`motion/react`** for in-view reveals, count-ups, bar growth and staggered heatmap highlights.
- No new UI dependencies.

Animation rules:

- Trigger on entering the viewport, not all at once on page load.
- Keep transitions short and never make the user wait before scrolling.
- No scroll hijacking, and no heavy parallax.
- Under `prefers-reduced-motion`, show final values immediately with no movement (`useReducedMotion`).
- Stagger sparingly: the heatmap has about 365 cells, so animate months or the highlighted cells, not every cell.

Visual direction: **warm scrapbook + bold editorial**.

- Cream paper background (`#FFFBF0`, as in `PageBackground`) with the red brand palette.
- Sketchy borders and `font-hand` accents.
- Oversized numbers, sticker-style badges for awards, food doodles.
- Every color needs a dark-theme counterpart (D8), with strong contrast in both themes.
- Keep the global font system; use `font-hand` only for accents.

## 10. States

| State | Behavior |
| --- | --- |
| Loading | `loading.tsx`: a light branded skeleton |
| Signed out | redirect to `/login?next=/recap/<year>` |
| Invalid year | `notFound()` |
| No Prisma profile | "Chưa tìm thấy hồ sơ đặt cơm của bạn", with a re-login link and a suggestion to contact the Daily Lunch admin |
| No orders in the year | a friendly year-specific empty recap (cover + message), no charts, and the linking hint from 8.5 |
| Sparse (5.8) | numbers, favorite food, timeline and heatmap only |
| Period in progress (before 30 November ends) | the cover chip ends at today; future months shown as "chưa tới" |
| No favorite food | friendly message in section 03 |
| Database error | `error.tsx` with a retry; details logged on the server |

## 11. Testing

### Setup

Add `vitest` as a dev dependency and an `npm test` script. Tests cover pure functions only and never touch the database.

### Unit tests (calculation layer)

1. No orders: zeros and `null`s, no `NaN`.
2. One order with one food.
3. Two orders on one date count as one order day.
4. Several items in one order count as several food selections.
5. A 10k order counts toward orders, days and value, and adds zero food selections.
6. `topFoods` ranks ties deterministically, including a tie for the third podium place.
7. Name normalization merges case and whitespace variants and keeps the most common spelling.
8. Zero food selections give a `null` share.
9. Monthly stats always have 11 entries (January to November), zero months included; future months are flagged while the period is in progress.
10. The highest-value month differs from the most active month.
11. A streak over service days survives weekends and holidays.
12. A streak breaks when the user skips a service day, and a streak across a month or year boundary is counted correctly.
13. Leap year (2028) heatmap and range.
14. Period range: `2025-12-31` and `2026-12-01` keys are excluded; `2026-01-01` and `2026-11-30` are included. The database queries use the same half-open range (`recapRange`), so team figures stop at November too.
15. Date keys are read in UTC: the same results with `TZ=UTC` and `TZ=Asia/Ho_Chi_Minh` (run the suite under both).
16. Prices of 10k, 30k, 35k and 40k sum exactly.
17. Personality rule boundaries (just below and at each threshold), priority order, and sparse → `null`.
18. Team percentile with ties in order days, a population under 5, and the below-50% copy branch.
19. Year validation: 2025, a future year and a non-number return not found.
20. `consistency` counts service days from the user's first order of the year; `openingDays` handled as an input number.
21. Profile resolution (with injected lookups): found by ID; found by email only when the email is confirmed; never by name; none → no-profile.
22. Guest linking helpers: guest vs target detection (UUID + email rules); same-day conflict detection; a guest and target that are the same row are rejected.

### Checks without a database

- Code review confirms that `page.tsx` and `getAnnualRecap` take the user ID only from `auth.getUser()`.
- Manual check on the running app (read-only, safe on live data): signed out → login → back to the recap; signed in → own recap.
- Linking tool: the agent checks only the page, the GET preview and the 403 for non-admins. **The agent never sends the POST.** The first real link is done by the admin, on a guest they have confirmed in person. The admin then checks that guest's recap and the order dropdown.

### Manual visual checks

Mobile, narrow desktop and wide desktop; light and dark theme; long Vietnamese names and food names; missing avatar; an empty account and a sparse account; reduced motion on; scroll smoothness on a mid-range phone.

## 12. Performance

The data is small: one user has at most about 250 orders a year, and the team query returns one row per active user. One server round trip with four parallel queries is enough. Select only the columns listed in 8.2. Avoid eager loading of decorative images. Keep the heatmap as plain DOM cells with CSS, not one animated component per cell.

## 13. Phases

### Phase 0: audit (done, 2026-12-08)

Code audit (3.1–3.5) and read-only data audit (3.6). Results:

- No date or price problems.
- Guest rows are a large share of 2026 orders, which led to D11.
- Personality thresholds were calibrated (6.06).

### Phase 1: data layer (done, 2026-12-08)

`types/recap.ts`, the `orderDate.ts` additions, `resolveProfile`, `getAnnualRecap`, `calculateAnnualStats`, `personality`, `foodName`, `guestLink` helpers, Vitest and all unit tests.

**Gate:** tests pass under both TZ values, and the output for the user's own account matches a manual count.

**Result:**

- 87 unit tests pass, and the calculation tests run under both `TZ=UTC` and `TZ=Asia/Ho_Chi_Minh`.
- A read-only check on the admin's own 2026 account matched independent SQL on every figure: orders, order days, order value, food selections, unique foods, order days per month, service days (216) and active users (62).

**Notes for Phase 3:**

- Food names are stored mostly in lowercase ("đậu tẩm hành"). Capitalize the first letter when displaying them.
- A user with the most order days gets percentile 100. Use dedicated copy for that case, e.g. "Bạn là người ăn đều nhất team".

### Phase 2: guest linking tool

The admin page and API from 8.5. Ship this first, on its own, so the admin can link guests while the recap is still being built.

**Gate:** non-admins get 403 or not found; the preview shows correct counts and conflicts; `npm run build` passes. The admin runs the first real link.

**Status (2026-12-08):** complete; committed as e31123d.

- Checked by the agent:
  - `npm run build` passes, with `/admin/link-users` and `/api/admin/link-users` both dynamic;
  - signed out, or with a bogus cookie, the API returns 403;
  - signed out, the page redirects to `/login`.
- Checked by the admin: the preview counts, a real link, and the access rules.

### Phase 3: page and sections

The route, all eight sections without animation, every state from Section 10, dark theme, login `next`, navbar link and banner.

**Gate:** every value renders correctly without animation; `npm run build` passes.

**Status (2026-12-08):** complete; committed as ae9c8f9. The admin checked the banner and the recap values signed in, and asked for a softer palette (done in Phase 4).

- Files:
  - route: `src/app/recap/[year]/{layout,page,loading,error}.tsx`;
  - sections in `src/components/recap/`: `RecapCover`, `RecapNumbers`, `FoodPodium`, `MonthlyTimeline`, `HabitHeatmap`, `FoodPersonality`, `SpecialAwards`, `RecapClosing`, composed by `RecapStory`, which numbers the sections in the order shown;
  - states: `RecapNoProfile`, and the no-orders section inside `RecapStory`;
  - entry points: `RecapPromo.tsx` (banner and `useRecapPromo`), `NavBar.tsx`, `src/app/page.tsx`;
  - helpers: `src/lib/recap/format.ts` and `promo.ts`, both with tests.
- All sections are server components, so `RecapData` is never serialized to the browser; only the rendered markup is.
- Long tie lists name three items and count the rest ("Tháng 1, Tháng 2, Tháng 3 và 9 tháng khác"). Four items are still all named.
- `--font-hand` (Patrick Hand) was added to `@theme` in `globals.css`; Tailwind v4 has no `font-hand` utility without it.
- Checked:
  - `tsc`, `eslint` on the changed files, `npm test` (94 tests) and `npm run build` pass;
  - signed out: `/recap/2026` returns 307 to `/login?next=%2Frecap%2F2026`; `/recap/2025`, `/recap/2027`, `/recap/abc`, `/recap/02026` and `/recap/2026/extra` return 404; `/` returns 200 without the banner in the server HTML;
  - every section rendered with `renderToStaticMarkup` for a full year, a year in progress, a sparse user, a "Thuần Cơm" only user and a user with no orders, plus all seven personalities and the no-profile state: no `NaN`, `undefined`, `null` or `Infinity` in the text, and the section numbers run without gaps.
- Left to the admin, because the agent cannot sign in:
  1. Open `/recap/2026` signed in, in light and dark theme, on a phone and on a desktop.
  2. Sign out, open `/recap/2026`, sign in with Google and check that it comes back to the recap; repeat with email login.
  3. Check that the navbar link and the home banner appear.

### Phase 4: motion and polish

Reveals, count-ups, bar growth, heatmap highlights, reduced-motion fallback.

**Gate:** no scroll interference, smooth on mobile.

**Status (2026-12-08):** complete; committed as cadc28e after the admin's look.

- **Softer palette** (the admin found the full-screen `red-600` glaring):
  - no section has a solid red background any more. The tones are cream, blush (`#FCEDE8`), butter (`#FBF1DC`) and a warm charcoal for the heatmap, each with a dark counterpart;
  - red is kept for ink and accents, as two theme colours in `globals.css`: `recap-red` (`#b8402c`, at least 4.5:1 on every light tone) and `recap-coral` (`#f39580`, for dark backgrounds);
  - the cover is peach paper with soft radial glows and a hand-drawn underline under the year; the total card, the first podium place, the personality card and the home banner are white cards with a light offset shadow.
- **Motion** (`src/components/recap/motion.tsx`, `motion/react` through `LazyMotion` + `m`):
  - sections fade and lift in when they enter the viewport (`Reveal`), once;
  - numbers count up when they come into view (`CountUp`); the server HTML and screen readers get the final value, and only an `aria-hidden` copy is animated;
  - monthly bars grow from the baseline, staggered; the podium rises from 3rd to 1st; award stickers and the 12 heatmap months come in one after another (`Stagger`), never the ~365 cells; the personality card lands like a stamp;
  - the cover rises in with a CSS animation, so it shows before hydration; doodles drift slowly (CSS);
  - reduced motion: `MotionConfig reducedMotion="user"` drops all movement, count-ups show the final value at once, and the CSS animations are `motion-safe` only.
- Also:
  - the longest streak is highlighted in the heatmap (amber cells, with a legend entry);
  - the highest-value month is marked with 💰 on the chart when it differs from the most active month;
  - the timeline has a fixed plot area, so labels no longer squeeze the bars (an 18-day bar could look taller than a 19-day one);
  - the "dashed columns" note shows only when a future month exists.
- `/recap/[year]` first-load JS: 138 kB → 185 kB, almost all of it `motion`.
- Checked:
  - `tsc`, `eslint`, `npm test` (94) and `npm run build` pass; the render check of Phase 3 still passes;
  - static screenshots of every section in light and dark theme, mobile and desktop, from fixture data;
  - in headless Chrome over CDP, on a temporary fixture-only route (deleted afterwards, no database): count-ups wait at 0 below the fold, run when scrolled to and end on the exact value; bars grow; every element is visible after scrolling through; with `prefers-reduced-motion: reduce` the values are final at once and no transforms are applied; no hydration errors or exceptions in the console.
- Left to the admin: scroll the recap on a real phone and check that it feels smooth, in both themes.

### Phase 5: QA and release

- Test results and the manual checklist.
- A privacy review of the client payload: check the RSC props for any other user's data.
- Confirmation that no schema change happened and that the only data writes were admin-confirmed links.
- ~~Re-run the personality simulation on the complete January–November data (6.06).~~ Done 2026-12-09: no change.
- Short release notes with known limitations.

**Status (2026-12-08):** done by the agent, except the items left to the admin and the re-run after 2026-12-31.

- **Tests:** `npm test` passes (94 tests in 6 files) with `TZ` set to `UTC`, `Asia/Ho_Chi_Minh` and `America/Los_Angeles`. `tsc` and `eslint` pass on all 49 source files the branch changes. `npm run build` passes.
- **Routes, signed out (GET only):** `/recap/2026` → 307 to `/login?next=%2Frecap%2F2026`; `/recap/2025` and `/recap/abc` → 404; `/admin/link-users` → 307 to `/login`; `GET /api/admin/link-users` → 403.
- **Privacy review of the client payload:**
  - all recap sections are server components, so `RecapData` is never serialized; the browser gets rendered markup only;
  - the only client components are the motion wrappers, `CountUp` and `GrowBar` (numbers and class names), `Avatar`'s image (the user's own avatar URL), the banner and `error.tsx`;
  - team data is reduced on the server before calculation: `teamOrderDays` is a list of counts, `teamFoodCounts` is food names with counts, and `openingDays` is one number; no other user's ID, name or email reaches `RecapInput`, let alone the page.
- **Data and schema:**
  - `git diff main..HEAD -- prisma/` is empty, so there is no schema change and no migration;
  - the only database writes the branch adds are the link transaction (`order.updateMany` + `user.delete` in `src/lib/prisma/guestLink.ts`), run by the admin;
  - outside the recap, the branch changes only the login `next` handling, the middleware redirect for `/recap/<year>`, the navbar link, the home banner, two helpers added to `orderDate.ts` (existing functions untouched) and `globals.css`.
- **Fixes from the review:**
  - `safeNextPath` now resolves the path the way a browser does and keeps it only if it stays on this site. The old prefix check let `/<tab>/evil.example` through: browsers drop tabs and newlines from URLs, which turns it into `//evil.example`. Tests cover tab, newline and CRLF variants;
  - `POST /api/admin/link-users` now requires a JSON content type (415 otherwise), a second lock against cross-site form posts on top of the SameSite=Lax session cookie.
- **Manual checklist for the admin:**
  1. Signed out, open `/recap/2026`, sign in with Google and land back on the recap; repeat with email login.
  2. Open `/recap/2026` with an account that has no orders this year and see the empty state with the linking hint.
  3. If the owner of the legacy non-UUID row signs in, check that they see their own recap (email fallback, 5.4).
  4. Turn on reduced motion on a phone: values appear at once, nothing moves.
  5. ~~Run the personality simulation on the complete January–November data (6.06).~~ Done by the agent on 2026-12-09 with the admin's approval: the largest group is 32%, so no threshold changed.
- **Optional, needs the admin's approval:** a read-only run on live data that renders the recap of every user with orders and scans the HTML for any other user's name, `shortName`, email or ID.

### Addition: background music (2026-12-09)

Requested by the admin after Phase 5: music can be turned on from the recap and keeps playing across the site.

- **Decisions:** the admin supplies the track as an MP3 (`public/audio/recap-2026.mp3`, path in `RECAP_MUSIC` in `src/lib/recap/promo.ts`). It is turned on from the recap and keeps playing on other pages.
- **How it works:**
  - `MusicProvider` (`src/contexts/MusicContext.tsx`) sits in the root layout and owns one `Audio` element, so client-side navigation does not stop it; a full reload does;
  - the element is created on the first click, so nobody downloads the file unless they turn music on;
  - it loops at volume 0.5, with a 0.7 s fade in and out (iOS ignores volume, so there it starts and stops at once);
  - it sets Media Session metadata for lock-screen and headset controls; the element's own `playing` and `pause` events keep the buttons in step;
  - a missing or unreadable file shows a toast and resets, so a later click tries again.
- **Controls** (`src/components/MusicControls.tsx`):
  - a "Bật nhạc nền" button on the cover;
  - a floating round button at the bottom right, always shown on `/recap/<year>` and, elsewhere, only once music has been started in this visit;
  - both use `aria-pressed`, and the equaliser bars animate only under `motion-safe`.
- **No autoplay:** browsers block sound without a click, and music in an office should never start by surprise.
- **Checked** in headless Chrome over CDP with real clicks, on a temporary fixture-only route (deleted) with a generated test tune (removed):
  - nothing is fetched before the click;
  - a missing file shows the toast and stays off;
  - with the file it plays and the floating button appears;
  - after client-side navigation to `/login` it is still playing;
  - the floating button pauses and resumes it;
  - no console errors.
- `/recap/[year]` first-load JS: 185 kB → 196 kB.

### Addition: wish wall (2026-12-09)

Requested by the admin: a small block at the end of the recap where people leave a short wish or a few words about the year. Other people's wishes float up as bubbles with their avatar.

- **Decisions:**
  - the bubbles rise inside the last block only, above the form, and do not cover other sections;
  - this needs a new table. At the admin's request the agent pushed it to production on 2026-12-09, after previewing the diff (only the new table). It then enabled RLS and checked the catalog: RLS on, no policies, the app's role owns the table, and there is no drift left.
- **Data** (`RecapWish` in `prisma/schema.prisma`, SQL in `prisma/migrations/20261209000000_add_recap_wish/`):
  - one wish per user per year (unique `userId`, `year`); sending again replaces it;
  - deleted with the user (cascade);
  - RLS is on with no policies, so Supabase's Data API cannot read or write the table; Prisma, as the owner, is not affected.
- **Rules** (`src/lib/recap/wish.ts`, unit-tested):
  - at most 100 visible characters, counted as graphemes so an emoji or "ệ" counts as one;
  - stored as one tidy line: NFC, spaces collapsed, control and bidi characters removed;
  - only Google profile photos (`lh3.googleusercontent.com`, the one host `next.config.ts` allows) reach the client; any other avatar shows the first letter of the name.
- **Server** (`src/app/recap/[year]/actions.ts`, `src/lib/prisma/recapWish.ts`):
  - server actions `submitWish`, `deleteMyWish` and `deleteWishAsAdmin`. Each checks its arguments and takes identity only from the session, through `getRecapViewer` (`src/lib/recap/viewer.ts`), which the page uses too;
  - posting needs a profile, as viewing the recap does;
  - an order admin (`src/lib/orderAdmin.ts`) can remove any wish of that year; each removal logs the admin's email and the wish ID;
  - the page loads the newest 200 wishes. If that fails, for example before the table exists, the block says the wall is resting and the rest of the recap still works.
- **Client payload:** each wish carries its ID, message, author name, a checked avatar URL and a `mine` flag. It never carries a user ID or email.
- **UI** (`src/components/recap/RecapWishes.tsx`, `WishWall.tsx`): section "Lời chúc" in the blush tone, last for every user, including those without orders.
  - **The sky:**
    - 7 bubbles fly at once (4 on phones), on a 21 s CSS loop with even spacing;
    - when a bubble leaves the top, its slot takes the next wish in the queue that is not already flying, so every wish gets a turn;
    - only the "Dừng lại đọc" button pauses it. Hovering used to pause it too; that was removed on 2026-12-09 because the bubbles stuttered whenever the pointer crossed the wall.
  - **Reduced motion:** a still cloud of the newest 7.
  - **Screen readers:** the sky is decorative; the list under "Đọc tất cả N lời chúc" has every wish.
  - **The form:**
    - a live counter;
    - Enter sends, except while a Vietnamese input method is still composing;
    - the note under it says the wish is shown with the author's name and avatar.
  - **Own wish:** shown as a card with "Sửa" and "Xoá". Admins get a delete button per wish in the list.
- **Checked:**
  - unit tests for the rules and the queue;
  - a render check of all scenarios, including that a `<script>` in a message stays text;
  - headless Chrome on a temporary fixture-only route, since deleted. Nothing was sent:
    - bubbles rotate with no duplicates in view, and pause;
    - editing pre-fills the form and cancelling works;
    - the counter and the over-limit state work;
    - phone, reduced motion, dark, empty and unavailable states all render;
    - no hydration errors.
- **Release steps:** the table and RLS are already in production (2026-12-09), so only the deploy is left. For a new environment: run `npx prisma db push`, then `ALTER TABLE "RecapWish" ENABLE ROW LEVEL SECURITY;`, then deploy.
- `/recap/[year]` first-load JS: 196 kB → 201 kB.

### Addition: feedback round (2026-12-09)

The admin's feedback after trying the preview:

- **Period:**
  - the recap counts 1 January to 30 November only. One constant (`RECAP_LAST_MONTH = 11`) drives both the database range (`recapRange`) and the calculation (`recapLastDay`), so the user's orders and every team figure stop at the same day;
  - the timeline and the heatmap show 11 months;
  - the cover always states the period.
- **Copy:**
  - "Hành trình 12 tháng" is now "Hành trình <year>";
  - the streak stat is now "Chuỗi đặt cơm dài nhất".
- **Personality:** a face-down card that flips over when pressed.
  - The revealed side is inert and hidden from screen readers until then.
  - Focus moves to it after the flip.
  - Under reduced motion it switches without the turn.
- **Closing:** the "Về trang đặt cơm hôm nay" link is gone.
- **Wish wall:** hovering no longer pauses the bubbles; only "Dừng lại đọc" does.
- **Navbar, mobile menu only** (`src/components/NavBar.tsx`):
  - a "Trang chủ" row comes first, because phones hide the logo link;
  - the "Chế độ tối" row is gone, since the theme toggle stays in the top bar.
- **Checked:**
  - unit tests for the period bounds;
  - headless Chrome on a temporary fixture-only route, since deleted, with fixture orders running into December:
    - the cover chip reads "Số liệu từ 01/01 đến 30/11/2026";
    - 11 bars and 11 calendars, with no December cell;
    - the new labels;
    - the flip, with and without reduced motion: expanded state, inert faces and focus;
    - no closing link;
    - hover leaves the bubbles running and the button pauses them;
    - the mobile menu reads "Trang chủ, Recap 2026, …" without "Chế độ tối".

## 14. Acceptance criteria

Status as of 2026-12-08 (Phase 5):

- [ ] `/recap/2026` renders for a signed-in user; signed-out users go to login and return. *Renders: checked by the admin. Return after login: the 307 with `next` is checked; the full round trip waits for the admin (Phase 5 checklist, item 1).*
- [x] Identity comes only from the Supabase server session.
- [x] Only the user's own orders appear; team figures are anonymous aggregates and the client payload has no other user's IDs or names. *By code review (Phase 5); the optional live scan needs approval.*
- [x] Date filtering uses UTC date keys with a half-open year range; Vietnam time is used only for "today" and `createdAt`.
- [x] Total order value sums the stored prices and is labeled as order value, not payment.
- [x] Orders, order days and food selections are separate; 10k orders are handled as in 5.3.
- [x] Favorite foods handle ties and empty data; names are normalized.
- [x] Monthly chart always has January to November, with future months marked while the period is in progress.
- [x] The streak uses service days; weekday and streak rules are tested.
- [x] Personality and awards are deterministic, calibrated, and hidden for sparse users. *Calibration confirmed on the complete January–November data on 2026-12-09.*
- [x] All states in Section 10 are implemented.
- [x] Works on mobile, in light and dark theme, and with reduced motion. *Headless checks plus the admin's look before the Phase 4 commit.*
- [x] Navbar link and banner appear only during the promo window.
- [x] The linking tool is admin-only, refuses same-day conflicts, moves orders and deletes the guest row in one transaction, and logs an audit line.
- [ ] A signed-in owner of the legacy non-UUID row sees their recap through the confirmed-email fallback. *Unit-tested; needs that person to sign in (checklist item 3).*
- [x] `npm test` and `npm run build` pass.
- [x] No schema change; the only production data writes are links confirmed by the admin; no unrelated order or payment behavior changed. *Superseded by the wish wall: one new table, `RecapWish`, and writes limited to each user's own wish plus admin removals.*

## 15. Known limitations and follow-ups

- **Unlinked guests.** A guest who never signs in, or whose row is not linked yet, has no recap, and team figures count them separately. Linking depends on each guest signing in and the admin acting.
- **Profile sync collisions.** `syncUserWithPrisma` still fails silently on a `shortName` or email collision; the recap works around the one known case with the email fallback, the account page does not.
- **Food names.** Dishes spelled differently beyond case and whitespace count as different foods.
- **Admin re-create.** `POST /api/orders/manage-orders` resets price and note (unused by the UI today).
- **Public order history.** Existing order APIs expose history without sign-in (3.5).
- **Early-morning orders.** Orders placed 00:00–07:00 Vietnam time are keyed to the previous day.
- **Link race.** `Order` has no unique (`userId`, `date`), so an order the target places between the conflict check and the move can leave two orders on one day. The window is a few milliseconds and the admin runs links by hand; link at a quiet time.
- **Bundle size.** `/recap/[year]` first-load JS is 201 kB, about 47 kB of it `motion`.
- **Wish moderation is after the fact.** Wishes appear as soon as they are sent; an admin removes unwanted ones from the list. There is no word filter.
- **Supabase Data API on older tables.** The new table has RLS. The older tables were created without it; whether the Data API can reach them has not been checked.

## 16. Instructions to the coding agent

1. Work phase by phase. After each phase, report changed files, tests run, assumptions and open questions.
2. Re-check the facts in Section 3 before relying on them.
3. Follow existing conventions; reuse the components listed in 3.1.
4. No new dependencies other than Vitest (dev). Do not use `framer-motion` in new code.
5. **Never call order write routes or the link POST yourself**: the local `.env` is the live database. Run database queries only with the user's approval, and only read-only.
6. No schema changes, migrations, `db push` or bulk data rewrites beyond the `RecapWish` table, which the admin pushes. The only writes this feature adds are admin-confirmed links (8.5) and each user's own wish. Never send a wish while testing locally: use fixtures.
7. Do not send other users' data to the client or the recap card, except wishes on the wish wall. The only server logs with personal data are the link audit line and the wish removal line.
8. Keep calculations in pure functions; components only present.
9. Never describe order value as money paid.
