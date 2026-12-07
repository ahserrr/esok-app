import type { MoneyProfile, Plan } from "../types";
import { addDays, monthKey, ymd } from "./money";
import { uid } from "./storage";

/** A made-up young worker in KL, for trying Esok out. Clearly labelled as sample data in the UI. */
export function sampleMoney(today = new Date()): MoneyProfile {
  const now = today.toISOString();
  return {
    incomes: [{ id: uid(), name: "Salary (sample)", amount: 2300, day: 25 }],
    balances: [
      { id: uid(), name: "Maybank (sample)", kind: "bank", amount: 850 },
      { id: uid(), name: "Cash", kind: "cash", amount: 60 },
      { id: uid(), name: "Touch 'n Go", kind: "ewallet", amount: 45 },
      { id: uid(), name: "ASB savings", kind: "savings", amount: 1200 },
    ],
    bills: [
      { id: uid(), name: "Room rent", kind: "essential", amount: 450, day: 1, addedAt: now },
      { id: uid(), name: "Food", kind: "essential", amount: 600, day: null, addedAt: now },
      { id: uid(), name: "Transport", kind: "essential", amount: 200, day: null, addedAt: now },
      { id: uid(), name: "Phone plan", kind: "essential", amount: 48, day: 15, addedAt: now },
      { id: uid(), name: "Spotify", kind: "subscription", amount: 16, day: 8, addedAt: now },
      { id: uid(), name: "PTPTN", kind: "loan", amount: 150, day: 28, owed: 18000, addedAt: now },
    ],
    oneOffs: [{ id: uid(), name: "Friend's wedding gift", amount: 100, date: ymd(addDays(today, 10)), dir: "out", addedAt: now }],
    savingsGoal: 200,
    balancesUpdatedAt: now,
  };
}

export function samplePlans(today = new Date()): Plan[] {
  const now = today.toISOString();
  return [
    { id: uid(), app: "SPayLater", provider: "spaylater", item: "Headphones", monthly: 89, monthsLeft: 3, dueDay: 10, anchor: monthKey(today), addedAt: now, instalments: 3 },
    { id: uid(), app: "Atome", provider: "atome", item: "Shoes", monthly: 133, monthsLeft: 2, dueDay: 18, anchor: monthKey(today), addedAt: now, instalments: 3 },
  ];
}
