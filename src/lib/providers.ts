import type { Provider } from "../types";

/**
 * Starting fee assumptions for each pay-later provider. Terms change, so every
 * number here can be edited by the user in My BNPL. Esok does not connect to
 * these providers' accounts; plans are entered by hand.
 *
 * Source for the defaults (checked Dec 2026): StashAway "Best Buy Now, Pay Later in
 * Malaysia 2026" - SPayLater 1 month free, 1.5%/month for 3-12 months, late fee up to RM10;
 * Atome pay-in-3 is 0% (first part at checkout), 6/12 months 1.5%/month, late fee up to RM23.
 */
export const DEFAULT_PROVIDERS: Provider[] = [
  {
    id: "spaylater",
    name: "SPayLater",
    tenures: [
      { months: 1, feePerMonthPct: 0 },
      { months: 3, feePerMonthPct: 1.5 },
      { months: 6, feePerMonthPct: 1.5 },
      { months: 12, feePerMonthPct: 1.5 },
    ],
    firstPayment: "next-month",
    lateFee: 10,
  },
  {
    id: "atome",
    name: "Atome",
    tenures: [
      { months: 3, feePerMonthPct: 0 },
      { months: 6, feePerMonthPct: 1.5 },
      { months: 12, feePerMonthPct: 1.5 },
    ],
    firstPayment: "today",
    lateFee: 23,
  },
];

/** Fee is charged per month on the purchase price (a flat rate). */
export function instalmentMaths(price: number, months: number, feePerMonthPct: number) {
  const feeTotal = round2(price * (feePerMonthPct / 100) * months);
  const total = round2(price + feeTotal);
  const monthly = round2(total / Math.max(1, months));
  return { feeTotal, total, monthly };
}

export const round2 = (n: number) => Math.round(n * 100) / 100;
