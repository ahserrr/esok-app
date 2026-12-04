import type { Plan, Settings, LogEntry } from "../types";

const KEYS = {
  plans: "esok.plans",
  settings: "esok.settings",
  log: "esok.log",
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

export function resetAll() {
  Object.values(KEYS).forEach((k) => localStorage.removeItem(k));
}

export const uid = () =>
  Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
