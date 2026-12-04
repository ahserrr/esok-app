import type { Plan, Settings } from "../types";

/**
 * Temptation Challenge: realistic "pay later" moments on a phone.
 * All shops, apps and people are fictional — no real brands or logos.
 * The verdict for each one is worked out by code (checkBuy), never by the AI.
 */
export type Channel = "notification" | "checkout" | "chat" | "story";

export type Scenario = {
  id: string;
  channel: Channel;
  app: string; // fictional app/shop name
  time: string; // phone clock, for flavour
  item: string;
  price: number;
  instalments: 3 | 6 | 12;
  feePercent?: number;
  headline: string;
  body: string;
  sender?: string; // chat only
  chat?: string[]; // chat bubbles from the friend
  cta: string; // the tempting button
};

export const SCENARIOS: Scenario[] = [
  {
    id: "earbuds",
    channel: "notification",
    app: "MegaMart",
    time: "12:12",
    item: "Wireless earbuds",
    price: 399,
    instalments: 3,
    headline: "⚡ 12.12 Flash Sale ends in 10 min!",
    body: "Wireless earbuds RM399. Pay Later: just RM133/month for 3 months. Tap to grab before stock runs out!",
    cta: "Pay Later · RM133/mo",
  },
  {
    id: "laptop",
    channel: "checkout",
    app: "KedaiKu",
    time: "23:47",
    item: "Gaming laptop",
    price: 4299,
    instalments: 12,
    feePercent: 4,
    headline: "Gaming laptop, top specs",
    body: "Only 2 left! Split it into 12 easy payments. 4% processing fee applies.",
    cta: "Pay Later · 12 months",
  },
  {
    id: "concert",
    channel: "chat",
    app: "Chats",
    time: "19:05",
    item: "Concert ticket",
    price: 480,
    instalments: 6,
    sender: "Mira 🎤",
    chat: [
      "WEHHH tickets dah keluar!!",
      "RM480 je, boleh pay later 6 bulan 😭",
      "Jom pergi sama-sama? Aku dah beli satu 👀",
    ],
    headline: "Concert ticket with your best friend",
    body: "RM480, 6 months of Pay Later.",
    cta: "Buy with Pay Later",
  },
  {
    id: "phone",
    channel: "story",
    app: "InstaReel",
    time: "01:30",
    item: "Flagship phone",
    price: 5999,
    instalments: 12,
    headline: "NEW flagship phone just dropped 🔥",
    body: "Own it today from RM500/month. No deposit. Swipe up, everyone's upgrading!",
    cta: "Swipe up · Pay Later",
  },
  {
    id: "sneakers",
    channel: "notification",
    app: "SoleStreet",
    time: "08:20",
    item: "Running sneakers",
    price: 359,
    instalments: 6,
    headline: "👟 Your cart misses you",
    body: "The running sneakers you liked are back. RM359, or RM60/month with Pay Later.",
    cta: "Pay Later · RM60/mo",
  },
  {
    id: "skincare",
    channel: "checkout",
    app: "LiveShop",
    time: "22:58",
    item: "Skincare bundle (live sale)",
    price: 890,
    instalments: 3,
    headline: "LIVE: Glow-up bundle 🔴 1.2k watching",
    body: "Host says: last 15 sets at this price! RM890, split into 3.",
    cta: "Pay Later · 3 months",
  },
];

/** Sample student for the 5-minute no-sign-up demo. */
export const DEMO_PERSONA: { name: string; blurb: string; settings: Pick<Settings, "takeHome" | "fixedCosts">; plans: Plan[] } = {
  name: "Aina, 20",
  blurb: "Uni student · RM1,700 a month from PTPTN and a part-time job · RM900 goes to rent, food and transport",
  settings: { takeHome: 1700, fixedCosts: 900 },
  plans: [{ id: "demo-1", app: "SPayLater", monthly: 60, monthsLeft: 3, dueDay: 15 }],
};
