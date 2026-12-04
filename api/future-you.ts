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

  if (monthly <= 0 || instalments <= 0) {
    res.status(400).json({ error: "missing numbers" });
    return;
  }

  const pctText = busiestPercent >= 999 ? "more than 100" : String(busiestPercent);

  const prompt = buildPrompt({
    language, monthly, instalments, busiestDue, spare, pctText, verdict, busiestMonth,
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

function buildPrompt(p: {
  language: Lang; monthly: number; instalments: number; busiestDue: number;
  spare: number; pctText: string; verdict: string; busiestMonth: string;
}): string {
  const langNote = {
    bm: "Write in Bahasa Melayu (casual).",
    en: "Write in English (casual).",
    manglish: "Write in Manglish (Malaysian English with lah/leh, casual).",
  }[p.language];

  const verdictNote = {
    fine: "The verdict is fine - suggest going ahead.",
    tight: "The verdict is tight - suggest choosing a shorter instalment plan.",
    risky: "The verdict is risky - suggest saving first for a few weeks instead.",
  }[p.verdict];

  return [
    `You are the user's future self, ${AGE} years old, speaking to their 20-year-old self in Malaysia.`,
    langNote,
    verdictNote,
    "Rules: first person ('I'/'aku'), warm, a little funny, never shaming, no emojis.",
    "Use simple everyday words a student would understand. Never say 'busiest month' or 'disposable income' - say 'the month you'll owe the most' and 'spare money'.",
    "Must be 45 to 65 words. Must mention the month they'll owe the most by name and exactly two real numbers from the list below.",
    "End with one clear action: go ahead, choose a shorter plan, or save first for a few weeks.",
    "Numbers: monthly instalment RM" + p.monthly.toFixed(2) + " for " + p.instalments + " months; in month " + p.busiestMonth +
      " they will owe RM" + p.busiestDue.toFixed(2) + "; spare money RM" + p.spare.toFixed(2) + " per month, which is " + p.pctText + "% used.",
    "Reply with the message only - no preamble, no quotes.",
  ].join("\n");
}

function template(
  language: Lang, verdict: string, monthly: number, instalments: number,
  busiestMonth: string, busiestDue: number, spare: number, pctText: string,
): string {
  const pct = busiestPercentText(pctText);
  if (language === "bm") {
    return `Hai, aku diri kau ${AGE} tahun nanti. Bayaran ni ${fmt(monthly)} sebulan selama ${instalments} bulan. Bulan paling penuh ialah ${busiestMonth}: ${fmt(busiestDue)} keluar dari duit lebih ${fmt(spare)} — itu ${pct}. ${bmVerdict(verdict)} Aku percaya kau boleh.`;
  }
  if (language === "manglish") {
    return `Eh, it's me, you ${AGE} years from now lah. This one is ${fmt(monthly)}/month for ${instalments} months. Busiest month ${busiestMonth}: ${fmt(busiestDue)} gone from your ${fmt(spare)} spare — ${pct} leh. ${manglishVerdict(verdict)} Trust me ok.`;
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
