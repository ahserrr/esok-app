# Esok

**Your future self, 7 years older, helps you decide before you tap "Pay Later".**

Esok is a mobile-first web app for young Malaysians juggling Buy Now Pay Later apps (ShopeePayLater, Grab PayLater, SPayLater, Atome...). Instead of being surprised on payday, you ask your future self first.

## What it does

1. **My plans** — add/edit/delete BNPL plans (app, monthly RM, months left, due day). Shows total due this month and a 6-month bar chart.
2. **"Should I buy this?" check** — enter item, price, instalment length (3/6/12 months, optional fee %). Esok stacks it on your existing plans and works out the busiest month as a % of your spare money (take-home pay − fixed costs, set once in Settings).
   - ≤ 25% → **fine** (go ahead)
   - 25–40% → **tight** (pick a shorter plan)
   - > 40% → **risky** (save first)
3. **Future You message** — the numbers are sent to the ILMU model, which replies as you at 27: warm, a little funny, never shaming, always mentioning the busiest month, two real numbers, and one action. Bahasa Melayu, English or Manglish.
4. **Read it out loud** — plays the message with the browser's speech synthesis.
5. **Decision log** — tap "Bought it", "Saved first" or "Skipped" after each check. A stats card shows checks, purchases avoided, and RM not borrowed.

## AI money assistant

Esok also works as a personal money assistant. Tabs: **Home**, **Money**, **BNPL**, **Buy?**, **Calendar**, **More** (Future You chat, Log, Challenge, Settings).

- **My Money**: income (with payday), bank / cash / e-wallet / savings balances, monthly costs (essentials, subscriptions, loans, credit cards; dated or spread across the month), one-off money in or out, and a monthly savings goal. Savings are never counted as spendable.
- **My BNPL**: SPayLater and Atome presets with editable fees and late fees (defaults from public sources, Dec 2026; terms change). Plans are added by hand. Esok does not connect to provider accounts.
- **Should I Buy?**: `src/lib/money.ts` calculates money left before payday, the lowest balance over the next 3 months and month-by-month totals, with and without the purchase. `api/money.ts` sends those facts (no item, account or bill names) to the ILMU model, which returns **Affordable**, **Affordable with Caution**, **Not Recommended** or **Insufficient Information** with its reasoning. Code then checks the reply: sentences quoting numbers Esok didn't calculate are dropped, missing income/balances force Insufficient Information, and a forecast that goes below RM0 can't be Affordable. If the AI is unreachable, a simple rule-based check is shown and labelled as such.
- **Payment calendar**: every bill, loan and BNPL payment by date, with paid / upcoming / overdue status and a cash-flow line for the next 3 months.
- **Overview**: AI health check of the same facts, cached until the numbers change.

## Privacy

All your data stays in your phone's localStorage. When you ask Future You, **only numbers** (amounts, months, percentages) go to the AI — built server-side, so no user text reaches the model. No login, no tracking.

## Run locally

```bash
npm install
npm run dev
```

For the AI message locally, create `.env.local`:

```
ILMU_API_KEY=your-ilmu-api-key
```

## Deploy to Vercel

```bash
npm i -g vercel
vercel link
vercel env add ILMU_API_KEY production
vercel deploy --prod
```

The AI call lives in `api/future-you.ts` (a serverless function) so the key never reaches the browser. If the AI fails or takes >12s, a same-numbers template message is used instead — the app never breaks.

## Stack

React 18 + Vite + TypeScript + Tailwind, Vercel serverless function, Web Speech API, installable PWA.

Live: **https://esok.vercel.app**
