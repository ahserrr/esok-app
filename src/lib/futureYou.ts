import type { CheckResult, Settings } from "../types";
import { fallbackMessage } from "./fallback";
import { pickRoast, roastLevel } from "./roast";

export const FUTURE_AGE = 27;

export type SafetyResult = { passed: boolean; reasons: string[] };
export type VerdictReply = {
  message: string;
  source: "ai" | "template";
  /** why the template was used, if it was */
  fallbackReason: "offline" | "blocked" | null;
  safety: SafetyResult | null;
  ms: number;
};

// Words Future You must never use: shaming or insulting the person.
const BANNED = [
  "stupid", "idiot", "dumb", "loser", "useless", "pathetic", "poor people", "lazy",
  "bodoh", "bangang", "bengap", "sial", "babi", "miskin", "pemalas",
];

/**
 * Deterministic safety gate. The AI proposes a message; code decides whether
 * it can be shown. Checks: every number is one Esok actually calculated, no
 * shaming words, sensible length.
 */
export function safetyGate(message: string, r: CheckResult): SafetyResult {
  const reasons: string[] = [];
  const allowed = new Set<number>(
    [r.monthly, r.busiestDue, r.spare, r.busiestPercent, r.instalments, r.totalWithFee, r.price, FUTURE_AGE, 20, 7, 100]
      .flatMap((n) => [Math.round(n), Math.floor(n), Math.ceil(n)]),
  );
  const year = r.busiestMonth.match(/\d{4}/)?.[0];
  if (year) allowed.add(Number(year));
  const nums = message.match(/\d[\d,]*(?:\.\d+)?/g) ?? [];
  const unknown = nums
    .map((s) => Number(s.replace(/,/g, "")))
    .filter((n) => Number.isFinite(n) && !allowed.has(Math.round(n)) && !(n < 10)); // small counts like "2 weeks" are fine
  if (unknown.length) reasons.push(`numbers Esok didn't calculate: ${unknown.slice(0, 3).join(", ")}`);
  const lower = message.toLowerCase();
  const bad = BANNED.filter((w) => new RegExp(`\\b${w}\\b`).test(lower));
  if (bad.length) reasons.push("shaming words");
  const words = message.trim().split(/\s+/).length;
  if (words > 110) reasons.push("too long");
  if (words < 8) reasons.push("too short");
  return { passed: reasons.length === 0, reasons };
}

/**
 * Ask the AI to explain a verdict that code already decided.
 * Only numbers are sent. Falls back to a local template (plus a roast line
 * when roast mode applies) if the AI is offline or fails the safety gate.
 */
export async function getVerdictMessage(r: CheckResult, settings: Settings): Promise<VerdictReply> {
  const t0 = performance.now();
  const level = settings.roast ? roastLevel(r.busiestPercent, r.verdict) : null;
  const template = () =>
    (level ? pickRoast(settings.language, level) + " " : "") + fallbackMessage(r, settings.language, FUTURE_AGE);
  const done = (x: Omit<VerdictReply, "ms">): VerdictReply => ({ ...x, ms: Math.round(performance.now() - t0) });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch("/api/future-you", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        monthly: r.monthly,
        instalments: r.instalments,
        busiestMonth: r.busiestMonth,
        busiestDue: r.busiestDue,
        spare: r.spare,
        busiestPercent: r.busiestPercent,
        verdict: r.verdict,
        language: settings.language,
        roast: settings.roast,
      }),
    });
    if (!res.ok) throw new Error("bad status");
    const data = await res.json();
    if (!data.message || typeof data.message !== "string") throw new Error("bad body");
    if (data.source !== "ai") return done({ message: template(), source: "template", fallbackReason: "offline", safety: null });
    const safety = safetyGate(data.message, r);
    if (!safety.passed) return done({ message: template(), source: "template", fallbackReason: "blocked", safety });
    return done({ message: data.message, source: "ai", fallbackReason: null, safety });
  } catch {
    return done({ message: template(), source: "template", fallbackReason: "offline", safety: null });
  } finally {
    clearTimeout(timer);
  }
}
