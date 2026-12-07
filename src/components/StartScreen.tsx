import type { ReactNode } from "react";
import { motion } from "motion/react";
import Avatar from "./Avatar";
import { rm } from "../lib/calc";
import type { Settings } from "../types";

const STATS = [
  {
    big: "RM14.7b",
    text: "spent with Buy Now Pay Later in Malaysia in just the first half of 2026",
    source: "Finance Ministry, via The Star, Oct 2026",
    href: "https://www.thestar.com.my/news/nation/2026/10/15/youths-rack-up-rm54bil-in-bnpl-transactions",
  },
  {
    big: "36.7%",
    text: "of that money was spent by Malaysians under 30 (RM5.4b)",
    source: "Finance Ministry, via The Star, Oct 2026",
    href: "https://www.thestar.com.my/news/nation/2026/10/15/youths-rack-up-rm54bil-in-bnpl-transactions",
  },
  {
    big: "~70%",
    text: "of active BNPL users are lower-income earners",
    source: "Finance Ministry, via The Vibes, Oct 2026",
    href: "https://www.thevibes.com/articles/news/128543/lower-income-malaysians-make-up-70-of-bnpl-users-as-financing-hits-rm6.6b",
  },
];

export default function StartScreen({
  settings,
  setSettings,
  plansCount,
  locked,
  onAddPlans,
  onOpenPlanner,
  onOpenOverview,
  onOpenMoney,
  onChallenge,
  onJudge,
}: {
  settings: Settings;
  setSettings: (s: Settings) => void;
  plansCount: number;
  locked: boolean;
  onAddPlans: () => void;
  onOpenPlanner: () => void;
  onOpenOverview: () => void;
  onOpenMoney: () => void;
  onChallenge: () => void;
  onJudge: () => void;
}) {
  const spare = Math.max(0, settings.takeHome - settings.fixedCosts);
  const ready = settings.takeHome > 0;

  return (
    <div className="max-w-6xl mx-auto px-4 pb-16">
      <div className="grid lg:grid-cols-[1.15fr_1fr] gap-x-12 gap-y-8 items-start">
        {/* Left: the pitch */}
        <div className="lg:col-start-1 lg:row-start-1">
          <div className="card px-3 py-2 inline-flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
            <span className="eyebrow">Pay Later planner</span>
            <span className="text-stone-700">No sign-up. Your numbers stay on this phone.</span>
          </div>

          <motion.h1
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="font-display font-extrabold text-[2.6rem] sm:text-6xl leading-[1.02] tracking-tight mt-6"
          >
            Every Pay Later tap has a future. <span className="text-accent-600">Meet yours first.</span>
          </motion.h1>
          <p className="text-lg text-stone-700 mt-4 max-w-xl">
            Tell Esok what you earn and what you already owe. It works out the month it hurts most, and{" "}
            <b>Future You</b>, you at 27, explains any new buy in plain words: English, Bahasa Melayu or Manglish. A little roast included.
          </p>
        </div>

        {/* Left, below the pitch (after the setup card on phones) */}
        <div className="order-3 lg:order-none lg:col-start-1 lg:row-start-2">
          <div className="grid sm:grid-cols-3 gap-3">
            {STATS.map((s) => (
              <div key={s.big}>
                <p className="font-display text-4xl font-extrabold text-accent-700">{s.big}</p>
                <p className="text-sm text-stone-700 mt-1">{s.text}</p>
                <a href={s.href} target="_blank" rel="noreferrer" className="font-mono text-[11px] text-stone-500 underline">
                  {s.source}
                </a>
              </div>
            ))}
          </div>

          {/* The practice game lives apart from the planner so nobody mixes them up. */}
          <section className="mt-10 rounded-2xl border-2 border-dashed border-stone-300 p-4" aria-labelledby="practice-title">
            <p className="eyebrow text-stone-500">Separate from your planner · optional</p>
            <div className="flex items-start gap-3 mt-1">
              <span className="text-3xl" aria-hidden="true">🎯</span>
              <div className="flex-1">
                <h2 id="practice-title" className="font-semibold text-lg">Just want to practise? Try the Temptation Challenge</h2>
                <p className="text-sm text-stone-600">
                  A 5-minute game with fictional flash sales on a practice phone. It never changes your plans or numbers.
                </p>
                <div className="flex flex-wrap gap-x-4 gap-y-2 mt-3">
                  <button onClick={onChallenge} className="px-4 py-2 rounded-xl border border-ink font-semibold text-sm">
                    Open the challenge →
                  </button>
                  <button onClick={onJudge} className="text-sm font-semibold underline">At the event? Judge demo</button>
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* Right: set up the planner, money first */}
        <section className="card p-5 lg:col-start-2 lg:row-start-1 lg:row-span-2" aria-labelledby="start-title">
          <p className="eyebrow">Set up your planner · about 1 minute</p>
          <h2 id="start-title" className="text-2xl font-extrabold mt-1">Start with your money</h2>
          <p className="text-sm text-stone-600">
            Future You can't judge a buy without knowing what you earn. No name or account, and nothing leaves this phone.
          </p>

          <Step n={1} title="Your money each month" done={ready}>
            {locked ? (
              <div className="text-sm rounded-lg bg-accent-50 px-3 py-2">
                You've filled in My Money in detail: {rm(settings.takeHome)} income, {rm(settings.fixedCosts)} monthly costs.{" "}
                <button onClick={onOpenOverview} className="font-semibold underline">Open Esok →</button>
              </div>
            ) : (<>
            <MoneyField
              label="Take-home money"
              hint="After tax: salary, PTPTN, allowance, part-time"
              value={settings.takeHome}
              onChange={(v) => setSettings({ ...settings, takeHome: v })}
              autoFocus
            />
            <MoneyField
              label="Must-pay costs"
              hint="Rent, food, transport, phone, bills you can't skip"
              value={settings.fixedCosts}
              onChange={(v) => setSettings({ ...settings, fixedCosts: v })}
            />
            {ready && (
              <p
                className={`text-sm rounded-lg px-3 py-2 ${
                  settings.fixedCosts > settings.takeHome ? "bg-red-50 text-red-700" : "bg-accent-50 text-accent-900"
                }`}
                aria-live="polite"
              >
                {settings.fixedCosts > settings.takeHome
                  ? `⚠️ Your must-pay costs are ${rm(settings.fixedCosts - settings.takeHome)} more than you get. Any Pay Later will be risky.`
                  : <>👉 Spare money: <b>{rm(spare)}</b> a month. This is what Pay Later eats into.</>}
              </p>
            )}
            </>)}
          </Step>

          <Step n={2} title="Pay Later you're already paying" done={plansCount > 0} disabled={!ready}>
            <p className="text-sm text-stone-600">
              {plansCount > 0
                ? `You have ${plansCount} plan${plansCount > 1 ? "s" : ""} saved.`
                : "SPayLater, Atome, Grab PayLater… add each one so Esok can see which month gets tight."}
            </p>
            <button
              onClick={onAddPlans}
              disabled={!ready}
              className="w-full py-4 rounded-2xl bg-ink text-white font-semibold text-lg disabled:opacity-35"
            >
              {plansCount > 0 ? "Open my plans →" : "Add my Pay Later plans →"}
            </button>
            <button
              onClick={onOpenPlanner}
              disabled={!ready}
              className="w-full py-3 rounded-2xl border border-ink font-semibold disabled:opacity-35"
            >
              {plansCount > 0 ? "Should I buy something? Check it" : "I don't have any yet, check a buy"}
            </button>
            <button onClick={onOpenMoney} disabled={!ready} className="w-full text-sm font-semibold underline disabled:opacity-35">
              Add balances, bills and payday for a fuller picture →
            </button>
            {!ready && <p className="text-xs text-stone-600">Fill in your take-home money first.</p>}
          </Step>

          <div className="mt-5 flex items-center gap-3 rounded-xl bg-stone-50 p-3">
            <Avatar size={40} animated />
            <p className="text-sm text-stone-700">
              Next, any time you're about to buy something, open <b>Buy?</b>. Esok checks it against your balances, bills, payday and plans, and the AI explains if it fits.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}

function Step({
  n,
  title,
  done,
  disabled = false,
  children,
}: {
  n: number;
  title: string;
  done: boolean;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={`mt-4 rounded-xl p-3 space-y-3 border-2 transition ${disabled ? "border-stone-200 opacity-60" : "border-ink"}`}>
      <p className="flex items-center gap-2 font-semibold">
        <span
          className={`shrink-0 w-7 h-7 rounded-full font-bold flex items-center justify-center ${
            done ? "bg-accent-600 text-white" : "bg-accent-100 text-accent-700"
          }`}
          aria-hidden="true"
        >
          {done ? "✓" : n}
        </span>
        <span>
          <span className="sr-only">Step {n}: </span>
          {title}
        </span>
      </p>
      {children}
    </div>
  );
}

function MoneyField({
  label,
  hint,
  value,
  onChange,
  autoFocus = false,
}: {
  label: string;
  hint: string;
  value: number;
  onChange: (v: number) => void;
  autoFocus?: boolean;
}) {
  return (
    <label className="block">
      <span className="block text-sm font-semibold">{label} <span className="font-normal text-stone-500">per month</span></span>
      <span className="block text-xs text-stone-600">{hint}</span>
      <span className="mt-1 flex items-center rounded-xl border border-stone-300 bg-white focus-within:border-ink">
        <span className="pl-3 font-mono text-stone-500">RM</span>
        <input
          type="number"
          inputMode="decimal"
          min={0}
          value={value || ""}
          autoFocus={autoFocus}
          onChange={(e) => onChange(Math.max(0, Number(e.target.value) || 0))}
          placeholder="0"
          className="w-full bg-transparent px-2 py-3 text-lg outline-none"
        />
      </span>
    </label>
  );
}
