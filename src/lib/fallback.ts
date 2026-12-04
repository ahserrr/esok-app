import type { CheckResult, Settings } from "../types";
import { rm } from "./calc";

const ADVICE: Record<CheckResult["verdict"], { bm: string; en: string; manglish: string }> = {
  fine: {
    bm: "Boleh teruskan, tapi bayar tepat masa ye.",
    en: "You can go ahead — just pay on time, ok?",
    manglish: "Can go ahead lah, but pay on time hor.",
  },
  tight: {
    bm: "Pilih tempoh lebih pendek kalau boleh, jangan memanjangkan hutang.",
    en: "Pick a shorter plan if you can — don't stretch the debt.",
    manglish: "Take shorter plan lah, don't drag the debt so long.",
  },
  risky: {
    bm: "Simpan dulu beberapa minggu. Esok punya kamu akan berterima kasih.",
    en: "Save first for a few weeks. Future you will thank you.",
    manglish: "Save first few weeks lah. Future you will say thank you one.",
  },
};

export function fallbackMessage(r: CheckResult, lang: Settings["language"], age: number): string {
  const advice = ADVICE[r.verdict][lang];
  const pct = r.busiestPercent >= 999 ? "way over" : `${r.busiestPercent}%`;
  if (lang === "bm") {
    return `Hai, aku diri kau ${age} tahun nanti. ${r.item} ni ${rm(r.monthly)} sebulan selama ${r.instalments} bulan. Bulan kau berhutang paling banyak ialah ${r.busiestMonth}: ${rm(r.busiestDue)} keluar dari duit lebih ${rm(r.spare)} — itu ${pct}. ${advice} Aku tahu kau boleh.`;
  }
  if (lang === "manglish") {
    return `Eh, me your future self ${age} years from now la. This ${r.item} is ${rm(r.monthly)}/month for ${r.instalments} months. In ${r.busiestMonth} you'll owe the most: ${rm(r.busiestDue)} gone from your ${rm(r.spare)} spare — that's ${pct} leh. ${advice} Trust me, I've seen it.`;
  }
  return `Hi, it's you, ${age} years older and wiser. This ${r.item} works out to ${rm(r.monthly)} a month for ${r.instalments} months. In ${r.busiestMonth} you will owe the most: ${rm(r.busiestDue)} leaves your ${rm(r.spare)} of spare money — that's ${pct}. ${advice} I believe in you.`;
}
