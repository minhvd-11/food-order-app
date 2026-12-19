# 🍱 Daily Lunch

Daily Lunch is Teko's internal web app for organizing the office's daily lunch order. Every day, an admin publishes the menu (parsed from a pasted text list via Gemini AI), teammates pick their food and price tier before the cutoff time, and admins can look up, edit, and get monthly spending stats per person — with an automatic announcement posted to Google Chat once the menu is confirmed.

## Features

- **Daily menu creation** — Admins paste a raw, messy list of dish names (Vietnamese, free text) into `/admin/parse`; Google Gemini extracts and cleans it into a structured food list, which is then saved as "today's menu".
- **Ordering** — On the home page, employees pick their name (or type a new one), choose a price tier (Thuần Cơm / Cơ bản / Hơi no / Ngập mồm), select dishes, add optional notes, and submit their order for the day. No sign-in is needed.
  - A picked name is sent as its profile id, and the order is booked on that profile without changing it.
  - A typed name creates a guest profile (its `id` and `shortName` are the name). A name that a profile already uses, as its name or its shortName (case ignored), is refused with 409; the form points to the list instead. Ordering never renames a profile: signed-in people rename themselves on `/account`, and Google sign-in sets the name only when the profile is created.
  - The logic lives in `src/lib/prisma/orderProfile.ts`.
- **Order lookup & history** — `/orders` lets anyone browse past orders grouped by day or by person. A "today's orders" modal shows/removes orders in real time and can copy the day's order list to the clipboard. People can delete only their own order of today, and only until ordering is locked; admins can delete any order.
- **Admin stats** — `/manage` aggregates each person's order count and total spend for a selected month (admins only).
- **Quản lý (`/admin`)** — one page with two tabs, linked as "Quản lý" in the navbar for admins:
  - **Phân quyền** (owner only): grant or remove the admin role for any account that has signed in with Google. See [Roles & admin access](#roles--admin-access).
  - **Nối hồ sơ khách** (admins): move a guest profile's orders (and bills) to the Google account of the same person, then delete the guest profile.
    - "Gợi ý nối" lists likely pairs: a guest whose shortName is an account's email local part, or failing that the same name (case ignored). Picking one only fills in the pair: the admin still checks the preview and confirms.
    - When the guest's shortName is the account's email local part, the account takes it back after the link (`thu.htm-2` becomes `thu.htm`).

  The old URLs `/admin/roles` and `/admin/link-users` redirect to `/admin?tab=roles` and `/admin?tab=link` (`next.config.ts`).
- **Announcements** — After saving a menu, admins trigger an announcement of the menu and ordering cutoff. It goes to the Google Chat space via an incoming webhook **and**, separately, as a 1:1 DM to everyone subscribed to the lunch Chat bot (see [Google Chat lunch bot](#google-chat-lunch-bot-per-user-dms)).
- **Order confirmation DM** — When someone submits an order, the Chat bot DMs them a confirmation card led by the order's number for the day (which people read out to collect their food, so it appears in the card header, as a highlighted row, and in the plain-text fallback), followed by the dishes they picked, their note, and the price tier. Only for people subscribed to the bot; the order is saved regardless of whether the DM succeeds.
- **Auth & profile** — Email/password and Google OAuth login via Supabase, with a profile page to view your personal order history and edit your display name. If a Google sign-in cannot be completed, `/auth/callback` sends the person to `/auth/auth-code-error`.
- **Light/Dark theme** — Full light/dark mode support (via `next-themes`) with a toggle switch in the navbar, respecting the system preference by default.
- **Lunar New Year mode** — When no menu is configured for the day, the home page shows an animated Tết-themed landing hero instead of the ordering form.

## Tech Stack

- **Framework:** [Next.js 15](https://nextjs.org) (App Router, Turbopack, Server Actions)
- **Language:** TypeScript, React 19
- **Styling:** Tailwind CSS v4, [shadcn/ui](https://ui.shadcn.com)-style components (Radix UI primitives + `class-variance-authority`), `next-themes` for dark mode
- **State:** Zustand (cart/order form state), React Context (current user)
- **Database:** PostgreSQL via [Prisma ORM](https://www.prisma.io)
- **Auth:** [Supabase](https://supabase.com) (email/password + Google OAuth, SSR-aware middleware session refresh)
- **AI:** Google Gemini (`@google/generative-ai`) for parsing free-text menus into structured food lists
- **Notifications:** Google Chat incoming webhook (space) + a Google Chat app/bot sending per-user DMs via the Chat API
- **Misc:** `sonner` (toasts), `framer-motion`/`motion` (animations), `date-fns`

## Data Model

Defined in [`prisma/schema.prisma`](prisma/schema.prisma):

- **User** — synced from Supabase auth (`id`, `name`, `shortName`, `email`, `avatarUrl`), plus `role` (`USER` or `ADMIN`, set from the Phân quyền tab on `/admin`). See [Profiles and shortNames](#profiles-and-shortnames).
- **Food** — a dish name; unique per name.
- **DayFood** — links a `Food` to a calendar `date`, i.e. "this dish is on today's menu".
- **Order** — one order per user per day, with a `price` tier and optional `note`.
- **OrderItem** — the dishes attached to an `Order`.
- **ChatSubscriber** — a Google Chat user subscribed to the bot's daily DM, storing their Chat user id and the 1:1 DM space to post into. Linked to a `User` by email, falling back to the email's local part vs `shortName`, since `User.email` is null for people created from the order form.

## Project Structure

```
src/
  app/
    page.tsx                 # Home: ordering form or Tết landing hero
    orders/                  # Order lookup/history page
    manage/                  # Monthly stats for admins
    admin/page.tsx           # "Quản lý": roles tab (owner) + guest linking tab (admins)
    admin/parse/             # AI menu parsing + save + announce
    account/                 # User profile page
    login/                   # Email + Google login
    api/
      foods/today/           # Today's configured menu
      orders/                # Create/list/filter/manage orders
      admin/                 # Parse-food (Gemini), save foods, announce, roles, link-users
      chat/bot/              # Google Chat app endpoint (subscribe/unsubscribe)
      users/                 # User profile CRUD
  components/                # NavBar, OrderSelection, modals, ThemeToggle, ui/...
  contexts/UserContext.tsx   # Current Supabase user + profile metadata
  store/useCartStore.ts      # Zustand store for the order-in-progress
  lib/
    prisma.ts                # Prisma client singleton
    googleChat.ts            # Chat API client (service account) + menu card
    googleChatEvents.ts      # Verifies + normalizes inbound Chat events
    chatNotifications.ts     # Per-user DMs for app events (order confirmation)
    supabase/                # Client/server/middleware Supabase helpers
prisma/                      # Prisma schema + migrations
```

## Getting Started

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

Create a `.env` (database) and `.env.local` (app secrets) with:

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string used by Prisma |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon/public key |
| `NEXT_PUBLIC_SITE_URL` / `SITE_URL` | Public base URL, used for OAuth redirects and announcement links |
| `GOOGLE_CLIENT_SECRET` | Google OAuth client secret (configured in Supabase auth provider) |
| `GEMINI_API_URL` / `GEMINI_API_KEY` | Google Gemini endpoint + key for menu parsing |
| `GOOGLE_CHAT_WEBHOOK` | Incoming webhook URL for the Google Chat **space** announcement |
| `GOOGLE_CHAT_SERVICE_ACCOUNT` | Service account JSON for the Chat bot (raw JSON or base64), enables per-user DMs |
| `GOOGLE_CHAT_PROJECT_NUMBER` | Cloud project number. Required if the app is a Chat **add-on** (it identifies the add-ons service agent that signs requests), and also serves as the audience if Authentication Audience is **Project Number** |
| `GOOGLE_CHAT_SERVICE_AGENT_EMAIL` | (optional) Explicit sender address to trust, instead of deriving it from the project number |
| `GOOGLE_CHAT_ENDPOINT_URL` | Set if the Authentication Audience is **HTTP endpoint URL** (recommended); must match the configured URL exactly |

Each announcement channel is independent: set only `GOOGLE_CHAT_WEBHOOK` and you get the space post, set only the two `GOOGLE_CHAT_*` bot vars and you get DMs, set all three and you get both.

### 2b. Google Chat lunch bot (per-user DMs)

Incoming webhooks can only post to a space — DMing a person requires a real Chat
app. One-time setup:

1. **Google Cloud project** → enable the **Google Chat API**.
2. **Service account** → create one, download its JSON key, and put the key in
   `GOOGLE_CHAT_SERVICE_ACCOUNT` (raw JSON, or base64 it to survive Vercel's
   env-var UI: `base64 -w0 key.json`). No domain-wide delegation is needed —
   the bot only ever posts as itself.
3. **Chat API → Configuration**:
   - *Application info*: App name (≤25 chars), Avatar URL (HTTPS, square
     PNG/JPEG, 256×256+), Description (≤40 chars). All three are required.
   - *Interactive features*: leave **Enable interactive features** on.
   - *Functionality*: 1:1 messaging is on by default; also tick **Join spaces
     and group conversations** if people should be able to `@mention` it.
   - *Connection settings*: **HTTP endpoint URL** →
     `https://<your-domain>/api/chat/bot`.
   - *Authentication Audience*: either option works —
     **HTTP endpoint URL** (Google's recommendation for self-hosted endpoints
     like Vercel) → set `GOOGLE_CHAT_ENDPOINT_URL` to that exact same URL, or
     **Project Number** → set `GOOGLE_CHAT_PROJECT_NUMBER` instead.
   - *Visibility*: add the people or a Google Group who should see the app. No
     Marketplace publishing or admin approval is needed for a team.
4. Set `GOOGLE_CHAT_PROJECT_NUMBER` to your Cloud project number. Google signs
   requests as one of two senders depending on how the app is built:
   `chat@system.gserviceaccount.com` for a classic Chat app, or
   `service-<PROJECT_NUMBER>@gcp-sa-gsuiteaddons.iam.gserviceaccount.com` when
   the app is a Chat add-on. The second is project-specific, so it has to be
   pinned to *your* project — trusting the whole `gcp-sa-gsuiteaddons` domain
   would let any Google Cloud project post to this endpoint. (If Google ever
   sends a different address, `GOOGLE_CHAT_SERVICE_AGENT_EMAIL` overrides the
   derived one; the rejection log names the address it saw.)
5. The endpoint verifies every request's bearer token and **rejects everything
   if no audience variable is set**, so a half-configured deploy can't be driven
   by strangers.

`GET /api/chat/bot` reports how the running deployment is configured — audience
mode, expected audience, and accepted senders — which is the fastest way to
check that Vercel actually picked up the variables (it does not apply new
environment variables to an existing deployment; you must redeploy).

Then anyone can find the bot in Google Chat, start a DM, and they're subscribed
automatically. In a DM the bot understands:

| Command | Effect |
| --- | --- |
| `subscribe` / `dk` / `đăng ký` | Start receiving the daily menu DM |
| `unsubscribe` / `huỷ` | Stop receiving it |
| `status` | Check whether you're subscribed |
| `help` | Show the command list |

Removing the app unsubscribes you. If a DM later fails because the app was
removed, that subscriber is deactivated automatically on the next announcement.

### 3. Set up the database

```bash
npm run prisma:generate   # generate the Prisma client
npm run prisma:push       # push the schema to your database
```

### 4. Run the dev server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to see the app.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the dev server (Turbopack) |
| `npm run build` | Production build |
| `npm run start` | Run the production build |
| `npm run lint` | Lint the project |
| `npm run prisma:generate` | Regenerate the Prisma client |
| `npm run prisma:push` | Push the Prisma schema to the database |
| `npm run prisma:studio` | Open Prisma Studio |

## Roles & admin access

There are three access levels, defined in `src/lib/roles.ts` and checked on the server by `src/lib/auth/access.ts`:

| Level | Who | Can |
| --- | --- | --- |
| Owner | `minh.vd@teko.vn` (`OWNER_EMAIL`), always | Everything an admin can, plus the Phân quyền tab on `/admin`. Its access cannot be removed from the UI. |
| Admin | Accounts the owner gave the `ADMIN` role | Create the menu and announce it, lock/reopen ordering, delete anyone's order, monthly stats and payments, link guest profiles (the Nối hồ sơ khách tab on `/admin`), remove recap wishes |
| User | Everyone else who is signed in | Order, delete their own order of today until ordering is locked, rename their own profile |

Every admin page and API route checks the level itself; the navbar only hides links. On `/admin`, the server decides which tabs exist: an admin who asks for `?tab=roles` gets the guest linking tab instead, and `/api/admin/roles` rejects anyone but the owner. Only accounts that have signed in with Google at least once can be given a role.

The `role` column comes from the migration `prisma/migrations/20261213000000_add_user_role`. **Apply it before deploying code that uses it**: the Prisma client reads `User.role`, so ordering breaks against a database without the column. The migration also enables RLS on `OrderLock`; `prisma db push` skips that statement, so after a push also run `ALTER TABLE "OrderLock" ENABLE ROW LEVEL SECURITY;` in the Supabase SQL editor.

## Monthly payments

Each person gets one bill per month, from December 2026 on (`FIRST_BILL_MONTH` in `src/lib/payments.ts`). What a bill owes is always the sum of that month's orders; only payments are stored (`MonthlyBill`, `Payment`).

- **People** see their bill for each month, with a VietQR code, on `/account`. Guests, who never sign in, use the bill's own link, `/pay/<token>`.
- **QR codes show only for months that are over, and only while an admin has them on**: the switch "Hiện mã QR thanh toán" on `/manage` (`PaymentSetting`, off by default). The month in progress shows a running total instead.
- **Admins** see who has paid on `/manage`:
  - copy each person's link;
  - copy a list of everyone who still owes money for a finished month, to paste in the lunch chat;
  - record a payment by hand (cash, or a transfer checked in the bank app), and undo it.
- **Transfer content** is the bill's payment code, e.g. `LUNCH2612K7Q2`: `LUNCH`, the month as `yyMM`, then 4 random characters.
- The QR payload is built in `src/lib/vietqr.ts`, so no outside QR service sees names or amounts.

### Automatic confirmation (SePay)

SePay watches the lunch account and posts every incoming transfer to `POST /api/payments/sepay` (`src/lib/sepay.ts`). A transfer is stored once per SePay id (`BankTransfer`). When its content holds a payment code, it counts towards that bill whatever the amount. The rest wait on `/manage` → "Chuyển khoản qua SePay", where an admin gives them to a person or sets them aside. The same panel counts this month's incoming transfers against SePay's free plan (50/month) and turns amber at 45.

There is no automatic reconciliation through SePay's API: its transactions have different ids from the webhook's, so matching them could count a transfer twice. If a delivery still fails after SePay's ~33 minutes of retries, replay it from SePay's dashboard (same id, so it is stored once), or record it by hand.

Setup on my.sepay.vn:
1. Link the MB account (Ngân hàng → Thêm tài khoản).
2. Payment-code rule (Cấu hình công ty → Cấu trúc mã thanh toán): prefix `LUNCH`, suffix 8–8 characters, letters and digits. The app also reads codes from the content itself.
3. Webhook (Webhooks → Thêm webhook):
   - URL `https://<site>/api/payments/sepay`, transaction type: tiền vào, account: the lunch account;
   - authentication **HMAC-SHA256**: put its Secret Key in `SEPAY_WEBHOOK_SECRET`;
   - content type JSON;
   - turn on "Tự động gửi lại khi server trả lỗi".
   - Do not filter by payment code: the panel needs every transfer.
4. "Gửi thử" should answer `{"success": true}`. The test call is ignored, so nothing is stored.

Environment (server only):

| Variable | Required | Meaning |
| --- | --- | --- |
| `PAYMENT_ACCOUNT_NUMBER` | yes | The MB account that receives lunch money. Without it, bills show no QR code. |
| `PAYMENT_ACCOUNT_NAME` | no | Account holder, shown next to the QR code |
| `PAYMENT_BANK_BIN` | no | NAPAS bank BIN, default `970422` (MB Bank) |
| `PAYMENT_BANK_NAME` | no | Default `MB Bank` |
| `SEPAY_WEBHOOK_SECRET` | for SePay | Secret Key of the HMAC-SHA256 webhook |
| `SEPAY_WEBHOOK_API_KEY` | no | Instead of HMAC, if the webhook uses "API Key" authentication |

The tables come from `prisma/migrations/20261218000000_add_monthly_bill` and `20261219000000_add_sepay_transfers`. **Push them before deploying**: linking a guest profile moves its bills, and the pages read the new tables. `prisma db push` skips the migrations' RLS lines and the COM→LUNCH code rename, so run those with `prisma db execute` after the push.

## Profiles and shortNames

`src/lib/prisma/syncUser.ts` makes the profile of a Google account on its first sign-in (from `/auth/callback`, or from `/account` if that failed):

- `name` comes from Google once. Later sign-ins refresh only `email` and `avatarUrl`, so a name changed on `/account` stays.
- `shortName` is the email's local part (`thu.htm@teko.vn` → `thu.htm`). Anyone can sign in with any Google account, and guests can type any name, so that shortName may already be held by a guest or by another domain. The account then gets the first free `thu.htm-2`, `thu.htm-3`, ... and the log says so (`[syncUser] shortName taken`).
- A guest is never merged automatically: whoever owns `thu.htm@gmail.com` must not get the orders and bills of the guest `thu.htm`. An admin links them from "Nối hồ sơ khách", where the pair shows up as a suggestion.
- If another profile already has the account's email (the Supabase user was made again with a new id), no profile is made and the log says `[syncUser] email already belongs to another profile`; fix it by hand.

## Security notes

- **Supabase Data API.** The anon key ships to every browser, so every table in `public` must have RLS on. The app reaches the database only through Prisma, as the table owner, so the tables need no policies. `prisma db push` skips the `ENABLE ROW LEVEL SECURITY` lines in the migrations: after a push, run them in the Supabase SQL editor, then check the result:

  ```sql
  select relname, relrowsecurity from pg_class
  where relnamespace = 'public'::regnamespace and relkind = 'r';
  ```

  Checked on 2026-12-19: all 13 tables have RLS on, with no policies.
- **Headers.** `next.config.ts` sends `frame-ancestors 'none'`/`X-Frame-Options: DENY`, `nosniff`, a referrer policy (`no-referrer` on `/pay/<token>`), HSTS and a Permissions-Policy, and turns off `X-Powered-By`. There is no script CSP: Next's inline scripts would need nonces.
- **Redirects after login.** `safeNextPath` (`src/lib/safeNext.ts`) keeps only paths on this site, including dot-segment tricks such as `/.//evil.com`.
- **Lunch thread.** Names, dishes and notes in the lock summary go through `inertChatText` (`src/lib/lunchThread.ts`), so `<users/all>` or `<url|text>` typed in an order cannot mention everyone or hide a link.
- **Supabase Auth settings** (dashboard, not code): keep sign-ups off and "Confirm email" and "Secure email change" on. The owner is recognised by email.

## Deployment

Deployed on [Vercel](https://vercel.com). See the [Next.js deployment docs](https://nextjs.org/docs/app/building-your-application/deploying) for details.
