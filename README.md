# Personal Finance Overview

A shared household finance tracker for a two-person budget. Set a monthly income
and savings goal, log expenses by category, and see where the money went — synced
live between both partners. Installable as a PWA and works offline.

Built with React + Vite + TypeScript + Tailwind CSS 4 + Recharts, backed by Firebase
(Google Auth + Firestore). Amounts are in Macedonian denars (MKD), formatted as
`1.500 ден`.

## Setup

```bash
npm install
cp .env.example .env.local   # fill in your Firebase project config
npm run dev
```

Open [http://localhost:5173](http://localhost:5173).

The `VITE_FIREBASE_*` values come from your Firebase project settings. Access is
additionally gated by `VITE_ALLOWED_EMAILS` (comma-separated allowlist); leave it
empty to allow any Google account.

## Build for production

```bash
npm run build
npm run preview
```

## Checks

```bash
npm run lint        # ESLint
npm run typecheck   # tsc
npm test            # Vitest (watch mode; add -- --run for a single run)
```

The CI workflow runs all three and a build on every push and pull request. The
site is deployed by Vercel, which builds each push to `main` (and a preview of
every other branch). Its settings, including the response headers, are in
`vercel.json`; the `VITE_*` values from `.env.example` are set in the Vercel
project's Environment Variables.

Google sign-in on the live site runs through the site's own address: `vercel.json`
forwards `/__/auth/*` to Firebase, so browsers that block cross-site storage can
finish a full-page sign-in. Each live domain needs `https://<domain>/__/auth/handler`
in the Google Cloud OAuth client's authorized redirect URIs, and the domain in
Firebase's authorized domains. Tests live next to the code (`src/**/*.test.ts`) and use synthetic data
only: no real statements or household data go in the repo.

## How data is shared

Data is **not** stored per-user. Both partners share a single household document
at `households/{HOUSEHOLD_ID}` (`HOUSEHOLD_ID` is a constant in
`src/config/household.ts`), with budgets, expenses, and categories as
subcollections underneath it.

- The first user creates the household and migrates any existing data.
- The partner signs in and shares their opaque Firebase UID ("link code"); an
  existing member adds it in the Household modal. There is no self-join.
- Access is enforced in `firestore.rules` by membership
  (`request.auth.uid in members`). Rules are deployed via the Firebase Console.

Expenses capture attribution (`createdBy` / `createdByName` / `createdAt`) from
the Google profile at write time, which powers the history feed and the
"who spent what" breakdown.

## Offline support

Firestore uses a persistent IndexedDB cache (`src/db/firebase.ts`). Reads are
served from cache when offline and writes are queued locally, then synced once
the connection returns — so logging an expense on a phone with no signal still
works.

## Features

- **Monthly budgets** — set income and savings goal per month; navigate months
  from the header. In the current month the summary shows a daily allowance
  (what's left ÷ days left) and the month-end pace.
- **Expense tracking** — add expenses with amount, category, memo, and date.
  Edit or delete any entry.
- **Spending chart** — donut chart of spend per category; click a slice or row to
  drill down.
- **Category drill-down** — sortable table of all expenses in a category with
  inline edit and delete.
- **Category management** — add, rename, or delete categories, each with an
  optional monthly limit. Deleting a category moves its expenses to "Other".
  Limit bars carry a tick for an even pace to the limit, and say "ahead of pace"
  when spending runs faster than the month.
- **Analysis**:
  - 6-month spending trend and savings vs goal. The month in progress is drawn
    as "so far" and left out of the averages.
  - Comparison with last month. While a month is in progress both are cut at
    today's date (1–12 Dec vs 1–12 Nov), so it's like for like.
  - Categories vs usual: each category against its average over the last 6
    months with spending, cut at the same day. Flagged when ≥30% and ≥1.000 ден
    above usual.
  - Top shops by chain or shop (from Shops & rules), with how much spending
    isn't linked to a shop yet.
  - Recurring payments: payees seen in 3 of the last 6 months, at most twice a
    month, at about the same amount (±15%), and whether this month's is paid.
  - Who spent what, headline metrics and categories over their limit.
- **Not spending** — shops marked "not spending" in Shops & rules (a broker, a
  savings account) are left out of every total, chart and analysis. The summary
  lists them on their own line, and "actually saved" includes them.
- **Import bank statement** (menu) — choose the statement PDF from e-banking;
  it's read on the device and never uploaded. Payments already entered by hand
  are linked (an entry with the same amount within a few days links on its own
  when nothing else could be meant), the rest get a category guessed from how
  the household filed its own entries, and new shops are remembered. Everything
  shows on one screen and nothing is saved until Import; only payments it
  can't decide are asked about. It asks whose statement it is (their habits
  guide the categories and new payments are added as theirs) and uses the
  payment time when the statement prints one.
- **Category suggestions** — typing a memo suggests a category from how the
  household filed it before. When a place has gone under more than one category
  (coffee at work vs out), who is entering, the amount and, for today's entries,
  weekday working hours (08:00–16:30) decide; when they don't, the form asks.
  Each person's most used categories come first on their own phone, and a known
  shop keeps its category when one entry is filed differently.
- **Extra income** — bonuses, gifts or refunds are added to a month in the
  Budget panel ("+ Add extra income"). They raise that month's income and what
  there is to spend; the savings goal stays as set.
- **Data check** (menu) — goes through every entry and lists what's worth
  fixing, each with a button: entries not linked to a shop and repeated memos
  no shop knows, likely double entries, entries filed unlike the rest at the
  same shop, transfers and cash counted as spending, limits far from the usual
  spend, and amounts far above the usual at a shop. Nothing changes until a
  button is pressed.
- **History** — a live feed of recently added items across the household, with an
  unread badge for entries added by your partner.
- **Backup / Restore** — export all data as JSON; import to restore.
- **Add from picture** — photograph a receipt, invoice or slip and the form fills
  itself in (total, date, shop, category). See [Receipt scanning](#receipt-scanning).

## Receipt scanning

The **Add from picture** button sends a receipt photo to a small server on the
home PC (`receipt-server/`). A local vision model (Ollama + `qwen3-vl`) reads the
final total, the date and the shop, and picks one of your categories. The form is
only pre-filled: you check it and tap Record. Typing an entry by hand works as
before.

- Photos are never stored: shrunk on the phone, read in memory on the PC, then dropped.
- Only signed-in accounts in the server's `ALLOWED_EMAILS` can use it.
- The button appears only when `VITE_RECEIPT_API_URL` is set (in `.env.local`,
  and as a GitHub Actions secret for the live site) and the phone is online.

**Setting up the home PC (Windows): [receipt-server/SETUP-WINDOWS.md](receipt-server/SETUP-WINDOWS.md).**

## Data model

| Entity   | Key fields |
|----------|-----------|
| Budget   | `id` (YYYY-MM), `income`, `savingsGoal` |
| Expense  | `id`, `amount`, `categoryId`, `description`, `date`, `month`, `createdBy`, `createdByName`, `createdAt` |
| Category | `id`, `name`, `isDefault`, `monthlyLimit?` |
| Household| `id`, `members[]`, `createdBy`, `createdAt` |
</content>
</invoke>
