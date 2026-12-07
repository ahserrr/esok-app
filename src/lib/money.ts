/**
 * All of Esok's money maths lives here. The AI never calculates: it gets the
 * results of these functions as structured facts and explains them.
 *
 * Rules that keep the numbers honest:
 * - "Available now" is bank + cash + e-wallet. Savings are never counted as spendable.
 * - A payment marked paid is assumed to have already left the balance, so it is
 *   not subtracted again. Due dates before an item was added are assumed paid too.
 * - An unpaid payment whose date has passed is overdue and is subtracted today.
 * - Costs with no due day (food, transport) are spread evenly across each day.
 * - Income that lands today or earlier this month is assumed to be in the balance already.
 */
import type { Bill, MoneyProfile, OneOff, Plan, Provider } from "../types";
import { instalmentMaths, round2 } from "./providers";

export type FlowKind = "income" | "essential" | "subscription" | "loan" | "card" | "bnpl" | "oneoff";
export type FlowStatus = "upcoming" | "paid" | "overdue";
export type FlowEvent = {
  key: string; // `${sourceId}:${date}`, used to mark paid
  sourceId: string;
  date: string; // YYYY-MM-DD
  name: string;
  amount: number;
  dir: "in" | "out";
  kind: FlowKind;
  status: FlowStatus;
  estimate?: boolean; // date guessed (e.g. income with no payday set)
  isNew?: boolean; // the purchase being checked
};

export type Ctx = {
  money: MoneyProfile;
  plans: Plan[];
  paid: Set<string>;
  today: Date;
};

// ---------- date helpers (local time, no time-of-day) ----------

const pad = (n: number) => String(n).padStart(2, "0");
export const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseYmd = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};
export const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
export const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
export const monthKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
const daysInMonth = (y: number, m: number) => new Date(y, m + 1, 0).getDate();
/** Date for `day` in month (y, m), clamped to the month's length (31 -> 30 Nov). */
const dayIn = (y: number, m: number, day: number) => new Date(y, m, Math.min(day, daysInMonth(y, m)));
const monthIndex = (key: string) => {
  const [y, m] = key.split("-").map(Number);
  return y * 12 + (m - 1);
};
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const shortDate = (s: string) => {
  const d = parseYmd(s);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
};
export const monthLabel = (d: Date) => `${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
export const daysBetween = (a: Date, b: Date) => Math.round((startOfDay(b).getTime() - startOfDay(a).getTime()) / 86400000);

// ---------- plans ----------

/** Dates of every payment counted in a plan's monthsLeft. */
export function planPaymentDates(p: Plan, today: Date): Date[] {
  const anchor = monthIndex(p.anchor ?? monthKey(today));
  const out: Date[] = [];
  for (let k = 0; k < p.monthsLeft; k++) {
    const idx = anchor + k;
    out.push(dayIn(Math.floor(idx / 12), idx % 12, p.dueDay));
  }
  return out;
}

/** Give older plans an anchor month so their payments stop when they should. */
export function migratePlans(plans: Plan[], today = new Date()): { plans: Plan[]; changed: boolean } {
  let changed = false;
  const next = plans.map((p) => {
    if (p.anchor) return p;
    changed = true;
    return { ...p, anchor: monthKey(today), addedAt: p.addedAt ?? today.toISOString() };
  });
  return { plans: next, changed };
}

// ---------- events ----------

function statusFor(date: Date, key: string, today: Date, paid: Set<string>, addedAt?: string): FlowStatus {
  if (paid.has(key)) return "paid";
  if (date >= today) return "upcoming";
  // Before the item was added to Esok: assume it was already paid.
  if (addedAt && date < startOfDay(new Date(addedAt))) return "paid";
  return "overdue";
}

/** Every dated money movement from the start of last month to `monthsAhead` months ahead. */
export function buildEvents(ctx: Ctx, monthsAhead = 4): FlowEvent[] {
  const today = startOfDay(ctx.today);
  const { money, plans, paid } = ctx;
  const out: FlowEvent[] = [];
  const firstIdx = today.getFullYear() * 12 + today.getMonth() - 1;
  const lastIdx = today.getFullYear() * 12 + today.getMonth() + monthsAhead - 1;
  const winStart = new Date(Math.floor(firstIdx / 12), firstIdx % 12, 1);
  const winEnd = new Date(Math.floor(lastIdx / 12), (lastIdx % 12) + 1, 0);

  for (let idx = firstIdx; idx <= lastIdx; idx++) {
    const y = Math.floor(idx / 12);
    const m = idx % 12;
    for (const inc of money.incomes) {
      if (!(inc.amount > 0)) continue;
      const estimate = inc.day == null;
      const d = dayIn(y, m, inc.day ?? 1);
      const key = `${inc.id}:${ymd(d)}`;
      // Income on or before today is assumed to be in the balance already.
      out.push({ key, sourceId: inc.id, date: ymd(d), name: inc.name, amount: inc.amount, dir: "in", kind: "income", status: d > today ? "upcoming" : "paid", estimate });
    }
    for (const b of money.bills) {
      if (!(b.amount > 0) || b.day == null) continue;
      const d = dayIn(y, m, b.day);
      const key = `${b.id}:${ymd(d)}`;
      out.push({ key, sourceId: b.id, date: ymd(d), name: b.name, amount: b.amount, dir: "out", kind: b.kind, status: statusFor(d, key, today, paid, b.addedAt) });
    }
  }

  for (const p of plans) {
    for (const d of planPaymentDates(p, today)) {
      if (d < winStart || d > winEnd) continue;
      const key = `${p.id}:${ymd(d)}`;
      out.push({ key, sourceId: p.id, date: ymd(d), name: p.app, amount: p.monthly, dir: "out", kind: "bnpl", status: statusFor(d, key, today, paid, p.addedAt), isNew: p.id === "__new__" });
    }
  }

  for (const o of money.oneOffs) {
    if (!(o.amount > 0)) continue;
    const d = parseYmd(o.date);
    if (d < winStart || d > winEnd) continue;
    const key = `${o.id}:${o.date}`;
    const status: FlowStatus = o.dir === "in" ? (d > today ? "upcoming" : "paid") : statusFor(d, key, today, paid, o.addedAt);
    out.push({ key, sourceId: o.id, date: o.date, name: o.name, amount: o.amount, dir: o.dir, kind: "oneoff", status, isNew: o.id === "__new__" });
  }

  return out.sort((a, b) => a.date.localeCompare(b.date) || (a.dir === "in" ? -1 : 1));
}

// ---------- totals ----------

const sum = (xs: number[]) => round2(xs.reduce((s, x) => s + x, 0));
const billsOf = (bills: Bill[], ...kinds: Bill["kind"][]) => bills.filter((b) => kinds.includes(b.kind));

export function totals(ctx: Ctx) {
  const { money, plans } = ctx;
  const today = startOfDay(ctx.today);
  const spendable = money.balances.filter((b) => b.kind !== "savings");
  const thisMonth = monthKey(today);
  const bnplThisMonth = sum(plans.flatMap((p) => planPaymentDates(p, today).filter((d) => monthKey(d) === thisMonth).map(() => p.monthly)));
  const bnplOutstanding = sum(
    plans.flatMap((p) =>
      planPaymentDates(p, today)
        .filter((d) => !ctx.paid.has(`${p.id}:${ymd(d)}`) && !(p.addedAt && d < startOfDay(new Date(p.addedAt))))
        .map(() => p.monthly),
    ),
  );
  const income = sum(money.incomes.map((i) => i.amount));
  const essentials = sum(billsOf(money.bills, "essential").map((b) => b.amount));
  const subscriptions = sum(billsOf(money.bills, "subscription").map((b) => b.amount));
  const debtPayments = sum(billsOf(money.bills, "loan", "card").map((b) => b.amount));
  const spreadMonthly = sum(money.bills.filter((b) => b.day == null).map((b) => b.amount));
  return {
    available: sum(spendable.map((b) => b.amount)),
    bank: sum(money.balances.filter((b) => b.kind === "bank").map((b) => b.amount)),
    cash: sum(money.balances.filter((b) => b.kind === "cash").map((b) => b.amount)),
    ewallet: sum(money.balances.filter((b) => b.kind === "ewallet").map((b) => b.amount)),
    savings: sum(money.balances.filter((b) => b.kind === "savings").map((b) => b.amount)),
    income,
    essentials,
    subscriptions,
    debtPayments,
    debtOwed: sum(billsOf(money.bills, "loan", "card").map((b) => b.owed ?? 0)),
    spreadMonthly,
    bnplThisMonth,
    bnplOutstanding,
    bnplPlans: plans.length,
    savingsGoal: money.savingsGoal,
    /** Income left after every regular monthly commitment this month, before savings goal. */
    freeThisMonth: round2(income - essentials - subscriptions - debtPayments - bnplThisMonth),
  };
}

// ---------- forecast ----------

export type Forecast = {
  points: { date: string; balance: number }[];
  lowest: { date: string; balance: number };
  firstNegative: string | null;
  overdueTotal: number;
};

export function forecast(ctx: Ctx, events: FlowEvent[], days = 92): Forecast {
  const today = startOfDay(ctx.today);
  const t = totals(ctx);
  const spreadDaily = (d: Date) => t.spreadMonthly / daysInMonth(d.getFullYear(), d.getMonth());
  const overdueTotal = sum(events.filter((e) => e.status === "overdue" && e.dir === "out").map((e) => e.amount));
  const byDate = new Map<string, number>();
  for (const e of events) {
    if (e.status !== "upcoming") continue;
    byDate.set(e.date, (byDate.get(e.date) ?? 0) + (e.dir === "in" ? e.amount : -e.amount));
  }
  let bal = t.available - overdueTotal;
  const points: Forecast["points"] = [];
  let lowest = { date: ymd(today), balance: Infinity };
  let firstNegative: string | null = null;
  for (let i = 0; i < days; i++) {
    const d = addDays(today, i);
    const key = ymd(d);
    bal += (byDate.get(key) ?? 0) - spreadDaily(d);
    const b = round2(bal);
    points.push({ date: key, balance: b });
    if (b < lowest.balance) lowest = { date: key, balance: b };
    if (b < 0 && !firstNegative) firstNegative = key;
  }
  return { points, lowest, firstNegative, overdueTotal };
}

export type PaydayView = {
  nextPayday: string | null;
  paydayAmount: number;
  paydayEstimated: boolean;
  daysToPayday: number | null;
  dueBeforePayday: FlowEvent[];
  dueTotal: number;
  spreadBefore: number;
  leftBeforePayday: number | null;
};

export function beforePayday(ctx: Ctx, events: FlowEvent[]): PaydayView {
  const today = startOfDay(ctx.today);
  const t = totals(ctx);
  const next = events.find((e) => e.kind === "income" && e.status === "upcoming");
  if (!next) {
    return { nextPayday: null, paydayAmount: 0, paydayEstimated: false, daysToPayday: null, dueBeforePayday: [], dueTotal: 0, spreadBefore: 0, leftBeforePayday: null };
  }
  const payday = parseYmd(next.date);
  const due = events.filter(
    (e) => e.dir === "out" && (e.status === "overdue" || (e.status === "upcoming" && parseYmd(e.date) < payday)),
  );
  let spread = 0;
  for (let d = today; d < payday; d = addDays(d, 1)) spread += t.spreadMonthly / daysInMonth(d.getFullYear(), d.getMonth());
  const dueTotal = sum(due.map((e) => e.amount));
  const paydayAmount = sum(events.filter((e) => e.kind === "income" && e.date === next.date && e.status === "upcoming").map((e) => e.amount));
  return {
    nextPayday: next.date,
    paydayAmount,
    paydayEstimated: !!next.estimate,
    daysToPayday: daysBetween(today, payday),
    dueBeforePayday: due,
    dueTotal,
    spreadBefore: round2(spread),
    // Without any balance entered, "left" would just be a made-up negative number.
    leftBeforePayday: ctx.money.balances.some((b) => b.kind !== "savings") ? round2(t.available - dueTotal - spread) : null,
  };
}

export type MonthSummary = {
  key: string;
  label: string;
  partial: boolean; // the current month, counted from today
  income: number;
  essentials: number; // dated essentials + spread costs
  subscriptions: number;
  debts: number;
  bnpl: number; // pay-later payments still to pay in this window
  bnplDueFullMonth: number; // all pay-later due this calendar month
  oneOffs: number;
  net: number;
};

export function monthSummaries(ctx: Ctx, events: FlowEvent[], count = 4): MonthSummary[] {
  const today = startOfDay(ctx.today);
  const t = totals(ctx);
  const out: MonthSummary[] = [];
  for (let i = 0; i < count; i++) {
    const first = new Date(today.getFullYear(), today.getMonth() + i, 1);
    const key = monthKey(first);
    const evs = events.filter((e) => e.date.startsWith(key));
    const live = evs.filter((e) => e.status === "upcoming" || (i === 0 && e.status === "overdue"));
    const of = (k: FlowKind) => sum(live.filter((e) => e.kind === k && e.dir === "out").map((e) => e.amount));
    const dim = daysInMonth(first.getFullYear(), first.getMonth());
    const spreadDays = i === 0 ? dim - today.getDate() + 1 : dim;
    const spread = round2((t.spreadMonthly * spreadDays) / dim);
    const income = sum(live.filter((e) => e.dir === "in").map((e) => e.amount));
    const essentials = round2(of("essential") + spread);
    const subscriptions = of("subscription");
    const debts = round2(of("loan") + of("card"));
    const bnpl = of("bnpl");
    const oneOffs = of("oneoff");
    out.push({
      key,
      label: monthLabel(first),
      partial: i === 0,
      income,
      essentials,
      subscriptions,
      debts,
      bnpl,
      bnplDueFullMonth: sum(evs.filter((e) => e.kind === "bnpl").map((e) => e.amount)),
      oneOffs,
      net: round2(income - essentials - subscriptions - debts - bnpl - oneOffs),
    });
  }
  return out;
}

// ---------- missing information ----------

export type Missing = { field: string; critical: boolean; text: string };

export function missingInfo(ctx: Ctx): Missing[] {
  const { money } = ctx;
  const out: Missing[] = [];
  if (!money.incomes.some((i) => i.amount > 0)) out.push({ field: "income", critical: true, text: "Monthly income not entered" });
  else if (money.incomes.every((i) => i.day == null)) out.push({ field: "payday", critical: false, text: "Payday not set, so it's assumed to be the 1st" });
  if (!money.balances.some((b) => b.kind !== "savings")) out.push({ field: "balances", critical: true, text: "Bank, cash or e-wallet balance not entered" });
  if (!money.bills.some((b) => b.kind === "essential")) out.push({ field: "essentials", critical: false, text: "No essential expenses entered (rent, food, transport)" });
  if (money.balancesUpdatedAt && money.balances.length) {
    const age = daysBetween(new Date(money.balancesUpdatedAt), ctx.today);
    if (age > 14) out.push({ field: "stale", critical: false, text: `Balances were last updated ${age} days ago` });
  }
  return out;
}

// ---------- snapshot + purchase scenario ----------

export function snapshot(ctx: Ctx) {
  const events = buildEvents(ctx);
  return {
    events,
    totals: totals(ctx),
    payday: beforePayday(ctx, events),
    forecast: forecast(ctx, events),
    months: monthSummaries(ctx, events),
    missing: missingInfo(ctx),
  };
}
export type Snapshot = ReturnType<typeof snapshot>;

export type BuyInput = {
  item: string;
  price: number;
  method: "now" | "bnpl";
  provider?: Provider;
  months?: number;
  feePerMonthPct?: number;
};

export type Purchase = {
  method: "now" | "bnpl";
  label: string; // "Pay in full now" | "SPayLater, 3 months"
  monthly: number;
  months: number;
  feeTotal: number;
  total: number;
  firstDate: string;
};

export function buyScenario(ctx: Ctx, input: BuyInput) {
  const today = startOfDay(ctx.today);
  let purchase: Purchase;
  let after: Ctx;
  if (input.method === "bnpl" && input.provider && input.months) {
    const { feeTotal, total, monthly } = instalmentMaths(input.price, input.months, input.feePerMonthPct ?? 0);
    const first = input.provider.firstPayment === "today" ? today : dayIn(today.getFullYear(), today.getMonth() + 1, Math.min(today.getDate(), 28));
    const plan: Plan = {
      id: "__new__",
      app: `${input.provider.name} (new)`,
      monthly,
      monthsLeft: input.months,
      dueDay: first.getDate(),
      anchor: monthKey(first),
      addedAt: today.toISOString(),
      provider: input.provider.id,
    };
    purchase = { method: "bnpl", label: `${input.provider.name}, ${input.months} month${input.months > 1 ? "s" : ""}`, monthly, months: input.months, feeTotal, total, firstDate: ymd(first) };
    after = { ...ctx, plans: [...ctx.plans, plan] };
  } else {
    const o: OneOff = { id: "__new__", name: "This purchase", amount: input.price, date: ymd(today), dir: "out", addedAt: today.toISOString() };
    purchase = { method: "now", label: "Pay in full now", monthly: 0, months: 0, feeTotal: 0, total: round2(input.price), firstDate: ymd(today) };
    after = { ...ctx, money: { ...ctx.money, oneOffs: [...ctx.money.oneOffs, o] } };
  }
  return { purchase, before: snapshot(ctx), after: snapshot(after) };
}
export type BuyScenario = ReturnType<typeof buyScenario>;

// ---------- facts for the AI ----------

const r0 = (n: number) => Math.round(n);

function moneyFacts(s: Snapshot) {
  const t = s.totals;
  return {
    available_now_bank_cash_ewallet: r0(t.available),
    savings_not_counted_as_spendable: r0(t.savings),
    monthly_income: r0(t.income),
    monthly_essential_expenses: r0(t.essentials),
    monthly_subscriptions: r0(t.subscriptions),
    monthly_loan_and_card_payments: r0(t.debtPayments),
    loans_and_cards_still_owed: r0(t.debtOwed),
    bnpl_plans_count: t.bnplPlans,
    bnpl_due_this_month: r0(t.bnplThisMonth),
    bnpl_still_to_repay_total: r0(t.bnplOutstanding),
    income_left_after_regular_commitments_this_month: r0(t.freeThisMonth),
    monthly_savings_goal: r0(t.savingsGoal),
    overdue_payments_total: r0(s.forecast.overdueTotal),
    savings_cover_months_of_essentials: t.essentials > 0 ? Math.round((t.savings / t.essentials) * 10) / 10 : null,
  };
}

function paydayFacts(s: Snapshot) {
  const p = s.payday;
  return {
    next_payday: p.nextPayday ? shortDate(p.nextPayday) : "unknown",
    payday_is_estimated: p.paydayEstimated,
    days_until_payday: p.daysToPayday,
    expected_income_on_payday: r0(p.paydayAmount),
    payments_due_before_payday: r0(p.dueTotal),
    day_to_day_spending_before_payday_estimate: r0(p.spreadBefore),
    money_left_just_before_payday: p.leftBeforePayday == null ? null : r0(p.leftBeforePayday),
  };
}

function monthFacts(s: Snapshot) {
  return s.months.map((m) => ({
    month: m.partial ? `${m.label} (rest of month)` : m.label,
    income: r0(m.income),
    essentials: r0(m.essentials),
    subscriptions: r0(m.subscriptions),
    loans_cards: r0(m.debts),
    bnpl: r0(m.bnpl),
    one_offs: r0(m.oneOffs),
    net: r0(m.net),
  }));
}

export function healthFacts(s: Snapshot) {
  return {
    money: moneyFacts(s),
    payday: paydayFacts(s),
    next_months: monthFacts(s),
    lowest_balance_next_3_months: { amount: r0(s.forecast.lowest.balance), date: shortDate(s.forecast.lowest.date) },
    balance_goes_below_zero_on: s.forecast.firstNegative ? shortDate(s.forecast.firstNegative) : null,
    bnpl_share_of_income_this_month_pct: s.totals.income > 0 ? r0((s.totals.bnplThisMonth / s.totals.income) * 100) : null,
    missing_information: s.missing.map((m) => m.text),
  };
}

export function buyFacts(sc: BuyScenario, price: number) {
  const { before, after, purchase } = sc;
  const peakBnpl = Math.max(...after.months.map((m) => m.bnplDueFullMonth));
  return {
    purchase: {
      price: r0(price),
      method: purchase.label,
      monthly_instalment: purchase.method === "bnpl" ? r0(purchase.monthly) : null,
      instalments: purchase.method === "bnpl" ? purchase.months : null,
      fees_total: r0(purchase.feeTotal),
      total_cost: r0(purchase.total),
      first_payment: shortDate(purchase.firstDate),
      price_as_pct_of_monthly_income: before.totals.income > 0 ? r0((price / before.totals.income) * 100) : null,
    },
    money_now: moneyFacts(before),
    before_purchase: {
      payday: paydayFacts(before),
      lowest_balance_next_3_months: r0(before.forecast.lowest.balance),
    },
    after_purchase: {
      payday: paydayFacts(after),
      lowest_balance_next_3_months: { amount: r0(after.forecast.lowest.balance), date: shortDate(after.forecast.lowest.date) },
      balance_goes_below_zero_on: after.forecast.firstNegative ? shortDate(after.forecast.firstNegative) : null,
      next_months: monthFacts(after),
      highest_monthly_bnpl_total: r0(peakBnpl),
      highest_bnpl_share_of_income_pct: after.totals.income > 0 ? r0((peakBnpl / after.totals.income) * 100) : null,
    },
    missing_information: before.missing.map((m) => m.text),
  };
}

/** Every number the AI may quote, for the number check. */
export function allowedNumbers(facts: unknown): Set<number> {
  const out = new Set<number>();
  const walk = (v: unknown) => {
    if (typeof v === "number" && Number.isFinite(v)) {
      for (const n of [v, Math.abs(v)]) [Math.round(n), Math.floor(n), Math.ceil(n)].forEach((x) => out.add(x));
    } else if (typeof v === "string") {
      (v.match(/\d[\d,]*(?:\.\d+)?/g) ?? []).forEach((s) => walk(Number(s.replace(/,/g, ""))));
    } else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === "object") Object.values(v).forEach(walk);
  };
  walk(facts);
  return out;
}
