import type { Plan, CheckResult, Verdict } from "../types";

type CheckInput = {
  item: string;
  price: number;
  instalments: 3 | 6 | 12;
  feePercent?: number;
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function rm(n: number): string {
  return "RM" + n.toLocaleString("en-MY", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

/** Monthly due for each of the next `months` months, from today. */
export function monthlyProjection(plans: Plan[], months = 6): { label: string; longLabel: string; total: number }[] {
  const out: { label: string; longLabel: string; total: number }[] = [];
  const now = new Date();
  for (let i = 0; i < months; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
    let total = 0;
    for (const p of plans) {
      if (i < p.monthsLeft) total += p.monthly;
    }
    out.push({
      label: `${MONTHS[d.getMonth()]} '${String(d.getFullYear()).slice(2)}`,
      longLabel: `${MONTHS[d.getMonth()]} ${d.getFullYear()}`,
      total,
    });
  }
  return out;
}

/** Busiest month once a new instalment is layered on top of existing plans. */
export function checkBuy(input: CheckInput, plans: Plan[], settings: { takeHome: number; fixedCosts: number }): CheckResult {
  const fee = input.feePercent ?? 0;
  const totalWithFee = Math.round(input.price * (1 + fee / 100) * 100) / 100;
  const monthly = Math.round((totalWithFee / input.instalments) * 100) / 100;
  const spare = Math.max(0, settings.takeHome - settings.fixedCosts);

  const projection = monthlyProjection(plans, 12);
  let busiestIdx = 0;
  let busiestDue = -1;
  projection.forEach((m, i) => {
    const due = m.total + monthly;
    if (due > busiestDue) {
      busiestDue = due;
      busiestIdx = i;
    }
  });

  const busiestPercent = spare > 0 ? Math.round((busiestDue / spare) * 100) : busiestDue > 0 ? 999 : 0;

  let verdict: Verdict;
  if (spare <= 0) verdict = busiestDue > 0 ? "risky" : "fine";
  else if (busiestPercent <= 25) verdict = "fine";
  else if (busiestPercent <= 40) verdict = "tight";
  else verdict = "risky";

  return {
    item: input.item,
    price: input.price,
    monthly,
    instalments: input.instalments,
    totalWithFee,
    busiestMonth: projection[busiestIdx].longLabel,
    busiestDue,
    spare,
    busiestPercent,
    verdict,
  };
}
