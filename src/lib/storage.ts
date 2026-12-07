import type { Plan, Settings, LogEntry, MoneyProfile, Provider, BuyAssessment } from "../types";
import { DEFAULT_PROVIDERS } from "./providers";

const KEYS = {
  plans: "esok.plans",
  settings: "esok.settings",
  log: "esok.log",
  money: "esok.money",
  providers: "esok.providers",
  paid: "esok.paid",
  buyLog: "esok.buyLog",
  health: "esok.health",
};

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown) {
  localStorage.setItem(key, JSON.stringify(value));
}

export const defaultSettings: Settings = { takeHome: 0, fixedCosts: 0, language: "en", roast: true };

export const loadPlans = () => read<Plan[]>(KEYS.plans, []);
export const savePlans = (p: Plan[]) => write(KEYS.plans, p);

export const loadSettings = (): Settings => ({ ...defaultSettings, ...read<Partial<Settings>>(KEYS.settings, {}) });
export const saveSettings = (s: Settings) => write(KEYS.settings, s);

export const loadLog = () => read<LogEntry[]>(KEYS.log, []);
export const saveLog = (l: LogEntry[]) => write(KEYS.log, l);

export const emptyMoney: MoneyProfile = { incomes: [], balances: [], bills: [], oneOffs: [], savingsGoal: 0, balancesUpdatedAt: null };
export const loadMoney = (): MoneyProfile => ({ ...emptyMoney, ...read<Partial<MoneyProfile>>(KEYS.money, {}) });
export const saveMoney = (m: MoneyProfile) => write(KEYS.money, m);

export function loadProviders(): Provider[] {
  const saved = read<Provider[]>(KEYS.providers, []);
  // Keep any edits the user made, and pick up presets added later.
  return DEFAULT_PROVIDERS.map((d) => saved.find((s) => s.id === d.id) ?? d);
}
export const saveProviders = (p: Provider[]) => write(KEYS.providers, p);

/** Keys of payments marked paid: `${sourceId}:${YYYY-MM-DD}`. */
export const loadPaid = () => read<string[]>(KEYS.paid, []);
export const savePaid = (p: string[]) => write(KEYS.paid, p);

export const loadBuyLog = () => read<BuyAssessment[]>(KEYS.buyLog, []);
export const saveBuyLog = (l: BuyAssessment[]) => write(KEYS.buyLog, l);

export const loadHealthCache = <T,>() => read<T | null>(KEYS.health, null);
export const saveHealthCache = (h: unknown) => write(KEYS.health, h);

export function resetAll() {
  Object.values(KEYS).forEach((k) => localStorage.removeItem(k));
}

export const uid = () =>
  Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
