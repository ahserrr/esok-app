import type { VercelRequest, VercelResponse } from "@vercel/node";

type Lang = "bm" | "en" | "manglish";

const AGE = 27;

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") {
    res.status(405).json({ error: "POST only" });
    return;
  }

  const b = req.body ?? {};
  const language: Lang = b.language === "bm" || b.language === "manglish" ? b.language : "en";
  const monthly = num(b.monthly);
  const instalments = num(b.instalments);
  const busiestDue = num(b.busiestDue);
  const spare = num(b.spare);
  const busiestPercent = num(b.busiestPercent);
  const verdict = ["fine", "tight", "risky"].includes(b.verdict) ? b.verdict : "tight";
  const busiestMonth = typeof b.busiestMonth === "string" && b.busiestMonth.length <= 12 ? b.busiestMonth : "next month";
  const roast = b.roast !== false;

  if (monthly <= 0 || instalments <= 0) {
    res.status(400).json({ error: "missing numbers" });
    return;
  }

  const pctText = busiestPercent >= 999 ? "more than 100" : String(busiestPercent);

  const roastLevel = !roast ? null : busiestPercent > 100 ? "broke" : verdict === "risky" ? "over" : null;
  const prompt = buildPrompt({
    monthly, instalments, busiestDue, spare, pctText, verdict, busiestMonth, roastLevel, language,
  });

  const key = process.env.ILMU_API_KEY;
  if (!key) {
    res.status(200).json({ message: template(language, verdict, monthly, instalments, busiestMonth, busiestDue, spare, pctText), source: "template" });
    return;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 11000);
  try {
    const r = await fetch("https://api.ilmu.ai/anthropic/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": key,
        "anthropic-version": "2023-06-01",
      },
      signal: controller.signal,
      body: JSON.stringify({
        model: "ilmu-glm-5.3-flash",
        max_tokens: 300,
        system: buildSystem(language),
        messages: [{ role: "user", content: prompt }],
      }),
    });
    if (!r.ok) throw new Error("ilmu status " + r.status);
    const data = await r.json();
    const text: string | undefined = data?.content?.find((c: { type: string }) => c.type === "text")?.text;
    if (!text) throw new Error("no text");
    const message = text.trim().slice(0, 600);
    res.status(200).json({ message, source: "ai" });
  } catch {
    res.status(200).json({
      message: template(language, verdict, monthly, instalments, busiestMonth, busiestDue, spare, pctText),
      source: "template",
    });
  } finally {
    clearTimeout(timer);
  }
}

function num(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

const LANG_RULE: Record<Lang, string> = {
  bm: "LANGUAGE: Write the whole message in casual Bahasa Melayu. Use 'aku' and 'kau'. Do not switch to English sentences.",
  en: "LANGUAGE: Write the whole message in plain, casual English only. Do not use any Malay words or Manglish particles (no 'aku', 'korang', 'lah', 'leh', 'simpan', 'tapi', 'dulu').",
  manglish: "LANGUAGE: Write in casual Manglish: mostly English with Malaysian particles like 'lah', 'leh', 'hor', and the odd Malay word. Use 'I' and 'you'.",
};

const VERDICT_LABEL: Record<string, string> = { fine: "Looks fine", tight: "A bit tight", risky: "Risky" };

function buildSystem(language: Lang): string {
  return [
    `You are the user's future self, ${AGE} years old, talking to your 20-year-old self who lives in Malaysia.`,
    LANG_RULE[language],
    "Tone: first person, warm, a little funny, never shaming, no emojis. Simple everyday words a student understands.",
    "Never say 'busiest month' or 'disposable income' - say 'the month you'll owe the most' and 'spare money'.",
    "Only use the numbers you are given. Never invent numbers and never do new maths with them.",
    "Reply with the message only - no preamble, no quotes, no labels, no notes about these instructions.",
    LANG_RULE[language],
  ].join("\n");
}

const ROAST_STYLE: Record<Lang, string> = {
  en: "Roast in plain English, like a cheeky Malaysian older sibling.",
  manglish: "Roast in Manglish, like a cheeky Malaysian makcik or abang at the mamak (lah, leh, aiyo, walao are fine).",
  bm: "Roast in casual Bahasa Melayu, like a cheeky Malaysian makcik or abang (amboi, weh are fine).",
};

function roastRule(level: "over" | "broke" | null, language: Lang): string[] {
  if (!level) return [];
  return [
    "",
    `ROAST MODE: they are ${level === "broke" ? "spending more than ALL their spare money" : "going over a safe budget"}.`,
    `Open with ONE short, playful roast sentence (max 20 words) about their spending, ${level === "broke" ? "a bit spicier" : "gentle"}.`,
    ROAST_STYLE[language],
    "Good roast topics: wallet crying, eating Maggi or roti kosong until payday, shopping like a Datuk, the ATM shaking its head.",
    "Tease the spending, never the person: nothing about looks, race, religion, gender, family, intelligence or money background. No swearing, no shaming.",
    "After the roast, be warm and helpful as usual. The roast counts toward the word limit.",
  ];
}

function buildPrompt(p: {
  monthly: number; instalments: number; busiestDue: number;
  spare: number; pctText: string; verdict: string; busiestMonth: string;
  roastLevel: "over" | "broke" | null; language: Lang;
}): string {
  const action = {
    fine: "go ahead (and pay on time)",
    tight: "choose a shorter instalment plan",
    risky: "save first for a few weeks instead",
  }[p.verdict];

  return [
    "Facts (all correct, use them as written):",
    `- Monthly instalment: RM${p.monthly.toFixed(0)} for ${p.instalments} months.`,
    `- The month they'll owe the most is ${p.busiestMonth}: RM${p.busiestDue.toFixed(0)} due in total across all their pay-later plans.`,
    `- Their spare money is RM${p.spare.toFixed(0)} a month.`,
    `- That month's payments use up ${p.pctText}% of their spare money.`,
    `- The app's verdict badge says "${VERDICT_LABEL[p.verdict]}". Your message must agree with that verdict.`,
    "",
    `Write 45 to 65 words. Mention ${p.busiestMonth} by name and exactly two of the numbers above.`,
    `If you mention the percentage, say it is how much of their spare money gets used up (not how much is left).`,
    `End with one clear action: ${action}.`,
    ...roastRule(p.roastLevel, p.language),
  ].join("\n");
}

function template(
  language: Lang, verdict: string, monthly: number, instalments: number,
  busiestMonth: string, busiestDue: number, spare: number, pctText: string,
): string {
  const pct = busiestPercentText(pctText);
  if (language === "bm") {
    return `Hai, aku diri kau ${AGE} tahun nanti. Bayaran ni ${fmt(monthly)} sebulan selama ${instalments} bulan. Bulan kau berhutang paling banyak ialah ${busiestMonth}: ${fmt(busiestDue)} keluar dari duit lebih ${fmt(spare)} — itu ${pct}. ${bmVerdict(verdict)} Aku percaya kau boleh.`;
  }
  if (language === "manglish") {
    return `Eh, it's me, you ${AGE} years from now lah. This one is ${fmt(monthly)}/month for ${instalments} months. In ${busiestMonth} you owe the most: ${fmt(busiestDue)}, gone from your ${fmt(spare)} spare — ${pct} leh. ${manglishVerdict(verdict)} Trust me ok.`;
  }
  return `Hi, it's you, ${AGE} years older. This works out to ${fmt(monthly)} a month for ${instalments} months. In ${busiestMonth} you'll owe the most: ${fmt(busiestDue)}, out of your ${fmt(spare)} spare money — that's ${pct}. ${enVerdict(verdict)} I believe in you.`;
}

function busiestPercentText(pctText: string): string {
  return pctText === "more than 100" ? "over 100%" : pctText + "%";
}

function fmt(n: number): string {
  return "RM" + n.toFixed(0).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}
const bmVerdict = (v: string) =>
  v === "fine" ? "Boleh teruskan, bayar tepat masa ye." :
  v === "tight" ? "Pilih tempoh lebih pendek kalau boleh." :
  "Simpan dulu beberapa minggu.";
const enVerdict = (v: string) =>
  v === "fine" ? "You can go ahead — just pay on time." :
  v === "tight" ? "Pick a shorter plan if you can." :
  "Save first for a few weeks.";
const manglishVerdict = (v: string) =>
  v === "fine" ? "Can go ahead lah, pay on time hor." :
  v === "tight" ? "Take shorter plan lah." :
  "Save first few weeks lah.";
