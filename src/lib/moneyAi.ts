import type { AiVerdict, Settings } from "../types";
import type { BuyScenario, Snapshot } from "./money";
import { allowedNumbers, buyFacts, healthFacts, shortDate } from "./money";
import { rm } from "./calc";

export type BuyAi = {
  verdict: AiVerdict;
  headline: string;
  why: string[];
  remaining: string;
  payday: string;
  months: string;
  risks: string[];
  alternatives: string[];
  source: "ai" | "estimate";
  note?: string;
};

export type HealthStatus = "healthy" | "okay" | "strained" | "insufficient";
export type HealthAi = {
  status: HealthStatus;
  headline: string;
  points: string[];
  risks: string[];
  tips: string[];
  source: "ai" | "estimate";
  note?: string;
};

async function callMoneyApi(mode: "buy" | "health", facts: unknown, language: Settings["language"]) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 28000);
  try {
    const res = await fetch("/api/money", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({ mode, facts, language }),
    });
    if (!res.ok) return { ok: false as const, reason: `status ${res.status}` };
    const data = await res.json();
    if (!data?.ok || !data.result) return { ok: false as const, reason: String(data?.reason ?? "no result") };
    return { ok: true as const, result: data.result as Record<string, unknown> };
  } catch {
    return { ok: false as const, reason: controller.signal.aborted ? "timeout" : "offline" };
  } finally {
    clearTimeout(timer);
  }
}

/** Drop any sentence that quotes a number Esok did not calculate. */
function numberGate(allowed: Set<number>) {
  const ok = (s: string) =>
    (s.match(/\d[\d,]*(?:\.\d+)?/g) ?? [])
      .map((x) => Number(x.replace(/,/g, "")))
      .every((n) => !Number.isFinite(n) || n <= 12 || allowed.has(Math.round(n)) || (n >= 2026 && n <= 2030));
  return {
    ok,
    text: (s: string) => (ok(s) ? s : ""),
    list: (xs: string[]) => xs.filter(ok),
  };
}

const UNAVAILABLE = "The AI couldn't be reached just now, so this is a simpler rule-based check.";

// ---------------- Should I Buy? ----------------

export async function assessBuy(sc: BuyScenario, price: number, language: Settings["language"]): Promise<BuyAi> {
  const facts = buyFacts(sc, price);
  const local = ruleBuy(sc, price);
  const critical = sc.before.missing.some((m) => m.critical);
  const api = await callMoneyApi("buy", facts, language);
  if (!api.ok) return { ...local, note: UNAVAILABLE };

  const r = api.result;
  const gate = numberGate(allowedNumbers(facts));
  let verdict = r.verdict as AiVerdict;
  let note: string | undefined;
  // Guards: code has the final say on two hard facts.
  if (critical && verdict !== "insufficient") {
    verdict = "insufficient";
    note = "Esok changed this to Insufficient Information because your income or balances are missing.";
  } else if (verdict === "affordable" && sc.after.forecast.firstNegative) {
    verdict = "caution";
    note = `Esok's forecast shows your balance going below zero on ${shortDate(sc.after.forecast.firstNegative)}, so this can't be marked Affordable.`;
  }
  const headline = gate.ok(r.headline as string) ? (r.headline as string) : local.headline;
  return {
    verdict,
    headline: verdict === r.verdict ? headline : local.headlineFor(verdict),
    why: gate.list(r.why as string[]).length ? gate.list(r.why as string[]) : local.why,
    remaining: gate.text(r.remaining as string) || local.remaining,
    payday: gate.text(r.payday as string) || local.payday,
    months: gate.text(r.months as string) || local.months,
    risks: gate.list(r.risks as string[]),
    alternatives: gate.list(r.alternatives as string[]),
    source: "ai",
    note,
  };
}

/** Plain rule-based fallback, used only when the AI can't be reached. */
export function ruleBuy(sc: BuyScenario, price: number): BuyAi & { headlineFor: (v: AiVerdict) => string } {
  const { before, after, purchase } = sc;
  const t = before.totals;
  const left = after.payday.leftBeforePayday;
  const low = after.forecast.lowest;
  const peakBnpl = Math.max(...after.months.map((m) => m.bnplDueFullMonth));
  const critical = before.missing.filter((m) => m.critical);
  const headlineFor = (v: AiVerdict) =>
    ({
      affordable: "This purchase looks manageable with what you've entered.",
      caution: "You could buy this, but it would squeeze your money.",
      not_recommended: "This purchase would likely leave you short for essentials or payments you already have.",
      insufficient: "Esok needs a bit more information before it can judge this purchase.",
    })[v];

  let verdict: AiVerdict;
  const why: string[] = [];
  if (critical.length) {
    verdict = "insufficient";
    critical.forEach((m) => why.push(m.text + "."));
  } else if (after.forecast.firstNegative || (left != null && left < 0) || (purchase.method === "now" && price > t.available)) {
    verdict = "not_recommended";
    if (after.forecast.firstNegative) why.push(`Your balance would go below zero on ${shortDate(after.forecast.firstNegative)}.`);
    if (purchase.method === "now" && price > t.available) why.push(`The price is more than the ${rm(t.available)} you have available now.`);
  } else {
    const thin = low.balance < Math.max(t.essentials * 0.25, 100);
    const stacked = t.income > 0 && peakBnpl > t.income * 0.2;
    const goalHit = t.savingsGoal > 0 && after.months.slice(1).some((m) => m.net < t.savingsGoal);
    verdict = thin || stacked || goalHit ? "caution" : "affordable";
    if (thin) why.push(`Your lowest balance in the next 3 months would be ${rm(low.balance)} on ${shortDate(low.date)}.`);
    if (stacked) why.push(`Pay-later would reach ${rm(peakBnpl)} in one month.`);
    if (goalHit) why.push(`It would make it harder to put aside your ${rm(t.savingsGoal)} monthly savings goal.`);
    if (!why.length) why.push(`Your lowest balance in the next 3 months stays at ${rm(low.balance)}.`);
  }
  return {
    verdict,
    headline: headlineFor(verdict),
    headlineFor,
    why,
    remaining:
      left == null
        ? "Esok can't work out what's left before payday without your payday."
        : `You'd have about ${rm(left)} left just before your next payday${after.payday.nextPayday ? ` (${shortDate(after.payday.nextPayday)})` : ""}.`,
    payday:
      after.payday.nextPayday && before.payday.leftBeforePayday != null && left != null
        ? Math.abs(before.payday.leftBeforePayday - left) < 0.01
          ? `Nothing is due before your next payday; the first payment is on ${shortDate(purchase.firstDate)}.`
          : `Before payday you'd go from ${rm(before.payday.leftBeforePayday)} to ${rm(left)} left.`
        : "",
    months:
      purchase.method === "bnpl"
        ? `It adds ${rm(purchase.monthly)} a month for ${purchase.months} months (${rm(purchase.feeTotal)} in fees).`
        : "Paying in full adds nothing to your next months' payments.",
    risks: [],
    alternatives: [],
    source: "estimate",
  };
}

// ---------------- Health summary ----------------

export async function assessHealth(s: Snapshot, language: Settings["language"]): Promise<HealthAi> {
  const facts = healthFacts(s);
  const local = ruleHealth(s);
  if (s.missing.some((m) => m.critical)) return local;
  const api = await callMoneyApi("health", facts, language);
  if (!api.ok) return { ...local, note: UNAVAILABLE };
  const r = api.result;
  const gate = numberGate(allowedNumbers(facts));
  return {
    status: r.status as HealthStatus,
    headline: gate.ok(r.headline as string) ? (r.headline as string) : local.headline,
    points: gate.list(r.points as string[]).length ? gate.list(r.points as string[]) : local.points,
    risks: gate.list(r.risks as string[]),
    tips: gate.list(r.tips as string[]),
    source: "ai",
  };
}

export function ruleHealth(s: Snapshot): HealthAi {
  const t = s.totals;
  const critical = s.missing.filter((m) => m.critical);
  if (critical.length) {
    return {
      status: "insufficient",
      headline: "Add your income and balances in My Money so Esok can look at your whole picture.",
      points: critical.map((m) => m.text + "."),
      risks: [],
      tips: [],
      source: "estimate",
    };
  }
  const points: string[] = [`After regular bills and pay-later, ${rm(t.freeThisMonth)} of your ${rm(t.income)} income is left this month.`];
  if (s.payday.leftBeforePayday != null) points.push(`You should have about ${rm(s.payday.leftBeforePayday)} left just before payday.`);
  if (t.bnplPlans) points.push(`${t.bnplPlans} pay-later plan${t.bnplPlans > 1 ? "s" : ""}: ${rm(t.bnplThisMonth)} due this month.`);
  const strained = !!s.forecast.firstNegative || t.freeThisMonth < 0 || s.forecast.overdueTotal > 0;
  const okay = !strained && (s.forecast.lowest.balance < t.essentials * 0.25 || (t.income > 0 && t.bnplThisMonth > t.income * 0.2));
  const risks: string[] = [];
  if (s.forecast.firstNegative) risks.push(`Your balance may go below zero on ${shortDate(s.forecast.firstNegative)}.`);
  if (s.forecast.overdueTotal > 0) risks.push(`${rm(s.forecast.overdueTotal)} of payments are overdue.`);
  return {
    status: strained ? "strained" : okay ? "okay" : "healthy",
    headline: strained ? "Your money looks stretched right now." : okay ? "Your money is okay, but the buffer is thin." : "Your money looks in good shape.",
    points,
    risks,
    tips: [],
    source: "estimate",
  };
}
