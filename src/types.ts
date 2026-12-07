export type Plan = {
  id: string;
  app: string; // e.g. "ShopeePayLater"
  monthly: number; // RM per month
  monthsLeft: number;
  dueDay: number; // 1-28
  /** Month ("YYYY-MM") of the first payment counted in monthsLeft. Older plans get the current month on load. */
  anchor?: string;
  /** When the plan was added (ISO). Due dates before this are assumed already paid. */
  addedAt?: string;
  provider?: string; // provider preset id, e.g. "spaylater", "atome"
  item?: string; // what was bought (stays on this phone)
  price?: number; // purchase amount, RM
  instalments?: number; // plan length in months
  feeTotal?: number; // processing fees over the whole plan, RM
};

export type Settings = {
  takeHome: number; // RM monthly take-home pay
  fixedCosts: number; // RM monthly fixed costs
  language: "bm" | "en" | "manglish";
  roast: boolean; // playful roast when going over budget
};

export type Verdict = "fine" | "tight" | "risky";

export type CheckResult = {
  item: string;
  price: number;
  monthly: number;
  instalments: number;
  totalWithFee: number;
  busiestMonth: string; // e.g. "Jan 2027"
  busiestDue: number; // RM due that month incl. this purchase
  spare: number; // RM spare per month
  busiestPercent: number;
  verdict: Verdict;
};

export type Decision = "bought" | "saved" | "skipped";

export type LogEntry = {
  id: string;
  result: CheckResult;
  decision: Decision | null; // null until user taps
  createdAt: string; // ISO
};

// ---- My Money ----

export type Income = { id: string; name: string; amount: number; day: number | null }; // monthly, day it lands
export type BalanceKind = "bank" | "cash" | "ewallet" | "savings";
export type Balance = { id: string; name: string; kind: BalanceKind; amount: number };
export type BillKind = "essential" | "subscription" | "loan" | "card";
export type Bill = {
  id: string;
  name: string;
  kind: BillKind;
  amount: number; // RM per month
  day: number | null; // due day; null = spread across the month (food, transport)
  owed?: number; // loans and cards: what's still owed in total
  addedAt?: string;
};
export type OneOff = { id: string; name: string; amount: number; date: string; dir: "out" | "in"; addedAt?: string };

export type MoneyProfile = {
  incomes: Income[];
  balances: Balance[];
  bills: Bill[];
  oneOffs: OneOff[];
  savingsGoal: number; // RM the user wants to put aside each month (0 = none)
  balancesUpdatedAt: string | null; // ISO
};

export type ProviderTenure = { months: number; feePerMonthPct: number };
export type Provider = {
  id: string;
  name: string;
  tenures: ProviderTenure[];
  firstPayment: "today" | "next-month";
  lateFee: number; // RM per late payment
};

export type AiVerdict = "affordable" | "caution" | "not_recommended" | "insufficient";

export type BuyAssessment = {
  id: string;
  createdAt: string;
  item: string;
  price: number;
  method: string; // "Pay now" or "SPayLater 3 months"
  verdict: AiVerdict;
  headline: string;
  why: string[];
  remaining: string;
  payday: string;
  months: string;
  risks: string[];
  alternatives: string[];
  source: "ai" | "estimate";
  note?: string; // e.g. why AI was not used, or a guard adjustment
};
