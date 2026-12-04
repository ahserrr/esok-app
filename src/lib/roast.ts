import type { Settings } from "../types";

type Lang = Settings["language"];
export type RoastLevel = "over" | "broke";

/**
 * Light, affectionate Malaysian-style roasts for when you go over budget.
 * Rules: tease the spending, never the person (no looks, race, religion,
 * gender, family or intelligence), no swearing.
 * "over"  = this buy eats more than 40% of spare money (verdict risky)
 * "broke" = you'd owe more than all your spare money
 */
const ROASTS: Record<Lang, Record<RoastLevel, string[]>> = {
  en: {
    over: [
      "Bold move, buying that when your wallet is already crying in the corner.",
      "At this rate your dinner plan is instant noodles, with the egg as a luxury upgrade.",
      "Your bank app called. It wants to know if you're okay.",
      "Payday is still far, and you're out here shopping like a tycoon.",
    ],
    broke: [
      "Bro, your spare money is already gone and you still want more instalments? Respect, but no.",
      "This plan costs more than your spare money. Even the ATM is giving you side-eye.",
      "You'll owe more than you have. Future me is eating bread with kaya for a month because of this.",
    ],
  },
  manglish: {
    over: [
      "Wah, so rich ah? Your wallet already crying also you want to add more.",
      "Like this end of month confirm eat Maggi everyday lah, telur also cannot afford.",
      "Aiyo, payday still so far, you already shopping like Datuk.",
      "Your bank account see you coming also want to run away liao.",
    ],
    broke: [
      "Eh hello, spare money already finish, still want to pay later? Pay with what, daun?",
      "This one more than your spare money leh. Even the ATM also shake head.",
      "Walao, you owe more than you have. Future me eat roti kosong whole month because of you.",
    ],
  },
  bm: {
    over: [
      "Amboi, gaya macam anak Datuk, padahal dompet dah menangis.",
      "Kalau macam ni, hujung bulan makan Maggi je, telur pun jadi barang mewah.",
      "Gaji lambat lagi, tapi shopping dah macam jutawan.",
      "Akaun bank kau tengok kau datang pun dah nak lari.",
    ],
    broke: [
      "Weh, duit lebih dah habis, nak bayar ansuran guna apa? Daun?",
      "Ni lebih dari duit lebih kau. ATM pun geleng kepala.",
      "Hutang lebih dari duit yang ada. Aku yang tua ni makan roti kosong sebulan sebab kau.",
    ],
  },
};

export function roastLevel(busiestPercent: number, verdict: string): RoastLevel | null {
  if (busiestPercent > 100) return "broke";
  if (verdict === "risky") return "over";
  return null;
}

export function pickRoast(lang: Lang, level: RoastLevel, seed = Math.random()): string {
  const list = ROASTS[lang][level];
  return list[Math.floor(seed * list.length) % list.length];
}
