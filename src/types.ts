export type Plan = {
  id: string;
  app: string; // e.g. "ShopeePayLater"
  monthly: number; // RM per month
  monthsLeft: number;
  dueDay: number; // 1-28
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
