import type { VercelRequest, VercelResponse } from "@vercel/node";
import { callIlmu } from "./_ilmu.js";

/**
 * AI money analysis. The app has already done every calculation; this route
 * only asks the AI to read those facts and explain them.
 *   mode "buy":    "Should I Buy?" assessment
 *   mode "health": financial health summary for Overview
 * Returns { ok: true, result } or { ok: false, reason } so the app can fall
 * back to its own rule-based estimate.
 */

type Lang = "bm" | "en" | "manglish";

const LANG_RULE: Record<Lang, string> = {
  en: "Write every text field in plain, simple English.",
  bm: "Write every text field in simple Bahasa Melayu.",
  manglish: "Write every text field in casual Malaysian English (Manglish), still clear and easy to read.",
};

const COMMON = [
  "You are Esok, a careful personal finance assistant for young adults in Malaysia. Amounts are in Malaysian ringgit (RM).",
  "You receive FACTS as JSON. The app calculated every number. Treat them as correct.",
  "Rules:",
  "- Use only numbers that appear in FACTS. Never invent figures, never do new arithmetic, never estimate percentages that are not given.",
  "- Savings are NOT spendable money. Do not suggest the purchase is fine because of savings, but you may mention savings as a safety net.",
  "- If something is listed under missing_information, say what is missing instead of guessing it.",
  "- Never promise or guarantee that anything is safe. Use words like 'looks', 'appears', 'likely'.",
  "- Base every point on the user's actual figures, not generic advice. Each point is one short sentence (max 25 words).",
  "- Be kind and direct. No shaming, no emojis.",
  "- Reply with ONE JSON object only. No markdown, no code fences, no text before or after.",
];

const BUY_SCHEMA = `{
  "verdict": "affordable" | "caution" | "not_recommended" | "insufficient",
  "headline": "one sentence verdict in plain words",
  "why": ["2-4 short reasons using the user's numbers"],
  "remaining": "one sentence: how much money is left before next payday after buying, using money_left_just_before_payday",
  "payday": "one sentence: how it affects the time until next payday",
  "months": "one sentence: effect on the next few months (bnpl totals, net per month)",
  "risks": ["0-3 specific risks"],
  "alternatives": ["0-3 better options if useful, e.g. shorter plan, wait until after payday, pay in full, save first"]
}`;

const BUY_GUIDE = [
  "Choose the verdict by judging the whole situation:",
  "- affordable: essentials, existing commitments and the next few months stay comfortably covered.",
  "- caution: possible, but it leaves a thin buffer, stacks pay-later payments, or eats into the savings goal.",
  "- not_recommended: it would likely leave too little for essentials or existing payments, or the balance goes below zero.",
  "- insufficient: income or current balances are missing, so a responsible answer is not possible.",
  "There are no fixed percentage thresholds; weigh everything together.",
];

const HEALTH_SCHEMA = `{
  "status": "healthy" | "okay" | "strained" | "insufficient",
  "headline": "one sentence summary of how their finances look",
  "points": ["2-4 observations from the figures: disposable income, commitments, payday gap"],
  "risks": ["0-3 specific risks"],
  "tips": ["2-3 personalised suggestions, e.g. how much to save monthly, which month to be careful in, where to cut"]
}`;

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") {
    res.status(405).json({ error: "POST only" });
    return;
  }
  const b = req.body ?? {};
  const mode = b.mode === "health" ? "health" : b.mode === "buy" ? "buy" : null;
  const language: Lang = b.language === "bm" || b.language === "manglish" ? b.language : "en";
  const facts = clean(b.facts, 0);
  if (!mode || !facts || typeof facts !== "object") {
    res.status(400).json({ error: "missing mode or facts" });
    return;
  }

  const key = process.env.ILMU_API_KEY;
  if (!key) {
    console.error("[money] ILMU_API_KEY is not set for this environment");
    res.status(200).json({ ok: false, reason: "no key" });
    return;
  }

  const system = [
    ...COMMON,
    LANG_RULE[language] + " Keep the JSON keys and the verdict/status values in English exactly as shown.",
    "",
    mode === "buy" ? BUY_GUIDE.join("\n") : "",
    "",
    "JSON shape:",
    mode === "buy" ? BUY_SCHEMA : HEALTH_SCHEMA,
  ].join("\n");

  const result = await callIlmu({
    key,
    tag: `money-${mode}`,
    system,
    messages: [{ role: "user", content: `FACTS:\n${JSON.stringify(facts)}` }],
    maxTokens: 2048,
    timeoutMs: 25000,
  });
  if (!result.ok) {
    res.status(200).json({ ok: false, reason: result.reason });
    return;
  }
  const parsed = parseJson(result.text);
  const valid = parsed && (mode === "buy" ? shapeBuy(parsed) : shapeHealth(parsed));
  if (!valid) {
    console.error(`[money-${mode}] unparseable reply: ${result.text.slice(0, 200)}`);
    res.status(200).json({ ok: false, reason: "bad json" });
    return;
  }
  res.status(200).json({ ok: true, result: valid, ms: result.ms });
}

/** Keep only plain JSON values, with limits, so nothing odd reaches the prompt. */
function clean(v: unknown, depth: number): unknown {
  if (depth > 4) return null;
  if (v === null || typeof v === "boolean") return v;
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v === "string") return v.slice(0, 120);
  if (Array.isArray(v)) return v.slice(0, 12).map((x) => clean(x, depth + 1));
  if (typeof v === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(v as Record<string, unknown>).slice(0, 40)) {
      if (/^[a-z0-9_]{1,60}$/i.test(k)) out[k] = clean(x, depth + 1);
    }
    return out;
  }
  return null;
}

function parseJson(text: string): Record<string, unknown> | null {
  const t = text.replace(/```(?:json)?/gi, "");
  const start = t.indexOf("{");
  const end = t.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    const v = JSON.parse(t.slice(start, end + 1));
    return v && typeof v === "object" ? v : null;
  } catch {
    return null;
  }
}

const str = (v: unknown, max = 300) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const list = (v: unknown, n = 4) => (Array.isArray(v) ? v.map((x) => str(x, 240)).filter(Boolean).slice(0, n) : []);

function shapeBuy(p: Record<string, unknown>) {
  const verdict = ["affordable", "caution", "not_recommended", "insufficient"].includes(p.verdict as string) ? (p.verdict as string) : null;
  const headline = str(p.headline);
  if (!verdict || !headline) return null;
  return {
    verdict,
    headline,
    why: list(p.why),
    remaining: str(p.remaining),
    payday: str(p.payday),
    months: str(p.months),
    risks: list(p.risks, 3),
    alternatives: list(p.alternatives, 3),
  };
}

function shapeHealth(p: Record<string, unknown>) {
  const status = ["healthy", "okay", "strained", "insufficient"].includes(p.status as string) ? (p.status as string) : null;
  const headline = str(p.headline);
  if (!status || !headline) return null;
  return { status, headline, points: list(p.points), risks: list(p.risks, 3), tips: list(p.tips, 3) };
}
