import { useState } from "react";
import { motion } from "motion/react";
import Avatar from "./Avatar";
import { DEMO_PERSONA } from "../lib/scenarios";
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
  onChallenge,
  onAsk,
  onAddPlans,
  onJudge,
}: {
  settings: Settings;
  setSettings: (s: Settings) => void;
  plansCount: number;
  onChallenge: (mode: "mine" | "demo") => void;
  onAsk: () => void;
  onAddPlans: () => void;
  onJudge: () => void;
}) {
  const [agreed, setAgreed] = useState(false);
  const [mode, setMode] = useState<"mine" | "demo">("mine");
  const spare = Math.max(0, settings.takeHome - settings.fixedCosts);
  const ready = mode === "demo" || settings.takeHome > 0;

  return (
    <div className="max-w-6xl mx-auto px-4 pb-16">
      <div className="grid lg:grid-cols-[1.15fr_1fr] gap-x-12 gap-y-8 items-start">
        {/* Left: the pitch */}
        <div className="lg:col-start-1 lg:row-start-1">
          <div className="card px-3 py-2 inline-flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
            <span className="eyebrow">5-minute challenge</span>
            <span className="text-stone-700">No sign-up. Nothing is bought.</span>
            <button onClick={onJudge} className="font-semibold underline">At the event? Use the Judge demo</button>
          </div>

          <motion.h1
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="font-display font-extrabold text-[2.6rem] sm:text-6xl leading-[1.02] tracking-tight mt-6"
          >
            Every Pay Later tap has a future. <span className="text-accent-600">Meet yours first.</span>
          </motion.h1>
          <p className="text-lg text-stone-700 mt-4 max-w-xl">
            Esok checks a buy against everything you already owe, works out the month it hurts most, and lets{" "}
            <b>Future You</b>, you at 27, explain it in plain words: English, Bahasa Melayu or Manglish. A little roast included.
          </p>

        </div>

        {/* Left, below the pitch (after the start card on phones) */}
        <div className="order-3 lg:order-none lg:col-start-1 lg:row-start-2">
          <button
            onClick={onAsk}
            className="w-full max-w-xl card p-4 flex items-center gap-3 text-left border-accent-600/60 hover:bg-accent-50 transition"
          >
            <Avatar size={44} animated />
            <span className="flex-1">
              <span className="block font-semibold text-lg">About to tap Pay Later right now?</span>
              <span className="text-sm text-stone-600">Ask Future You first. Type the item and price, get an answer in seconds.</span>
            </span>
            <span className="text-2xl text-accent-700" aria-hidden="true">→</span>
          </button>

          <div className="grid sm:grid-cols-3 gap-3 mt-8">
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
        </div>

        {/* Right: start card — your money first */}
        <section className="card p-5 lg:col-start-2 lg:row-start-1 lg:row-span-2" aria-labelledby="start-title">
          <p className="eyebrow">Step 1 · about 20 seconds</p>
          <h2 id="start-title" className="text-2xl font-extrabold mt-1">Start with your money</h2>
          <p className="text-sm text-stone-600">
            Future You needs two numbers to judge any buy. No name or account, and they never leave this phone.
          </p>

          <div
            className={`mt-4 rounded-xl p-3 space-y-3 border-2 transition ${mode === "mine" ? "border-ink" : "border-stone-300"}`}
            onFocus={() => setMode("mine")}
          >
            <MoneyField
              label="Money you get each month"
              hint="After tax: salary, PTPTN, allowance, part-time"
              value={settings.takeHome}
              onChange={(v) => setSettings({ ...settings, takeHome: v })}
              autoFocus
            />
            <MoneyField
              label="Must-pay costs each month"
              hint="Rent, food, transport, phone, bills you can't skip"
              value={settings.fixedCosts}
              onChange={(v) => setSettings({ ...settings, fixedCosts: v })}
            />
            {settings.takeHome > 0 && (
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
            <button onClick={onAddPlans} className="text-sm font-semibold underline text-left">
              {plansCount > 0
                ? `Already paying ${plansCount} Pay Later plan${plansCount > 1 ? "s" : ""}. Edit them →`
                : "Already paying any Pay Later? Add those plans too (optional) →"}
            </button>
          </div>

          <button
            onClick={() => setMode("demo")}
            aria-pressed={mode === "demo"}
            className={`mt-2 w-full rounded-xl p-3 flex gap-3 items-center text-left border-2 transition ${
              mode === "demo" ? "border-ink" : "border-stone-300 hover:bg-stone-50"
            }`}
          >
            <span className="text-2xl" aria-hidden="true">🎓</span>
            <span className="flex-1">
              <span className="block text-sm font-semibold">Just looking? Play as {DEMO_PERSONA.name}</span>
              <span className="block text-xs text-stone-600">{DEMO_PERSONA.blurb}</span>
            </span>
            <span className="tag border-ink text-ink">Sample</span>
          </button>

          <label className="mt-4 flex gap-3 items-start rounded-xl border border-stone-300 p-3 text-sm cursor-pointer">
            <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-1 w-5 h-5 accent-accent-600" />
            <span>
              I understand this is a simulation. The shops and deals are fictional, nothing is bought, and only numbers are sent to the AI.
            </span>
          </label>
          <button
            onClick={() => onChallenge(mode)}
            disabled={!agreed || !ready}
            className="mt-3 w-full py-4 rounded-2xl bg-ink text-white font-semibold text-lg disabled:opacity-35"
          >
            {mode === "demo" ? `Start as ${DEMO_PERSONA.name.split(",")[0]} (about 5 minutes) →` : "Start the challenge (about 5 minutes) →"}
          </button>
          <button
            onClick={onAsk}
            disabled={mode !== "mine" || settings.takeHome <= 0}
            className="mt-2 w-full py-3 rounded-2xl border border-ink font-semibold disabled:opacity-35"
          >
            Or ask Future You about a buy now
          </button>
          <p className="text-xs text-stone-600 mt-1">
            {!ready
              ? "Fill in the money you get each month, or play as the sample student."
              : !agreed
                ? "Tick the box above to start."
                : mode === "mine"
                  ? `Future You will use your numbers: ${rm(spare)} spare a month.`
                  : "Using the sample student's numbers."}
          </p>

          <h3 className="font-semibold mt-6">What happens in 5 minutes</h3>
          <ol className="mt-2 space-y-3">
            {[
              ["Practice phone", "Six realistic Pay Later moments arrive: flash sales, a friend's invite, a late-night live sale."],
              ["You decide, code judges", "Tap Pay Later or Not now. Esok's maths gives the verdict, and the agent picks your next moment based on your answer."],
              ["Future You explains", "Hear why from your future self, see every step in the agent trace, and get your Money Discipline score."],
            ].map(([t, b], i) => (
              <li key={t} className="flex gap-3">
                <span className="shrink-0 w-7 h-7 rounded-full bg-accent-100 text-accent-700 font-bold flex items-center justify-center">{i + 1}</span>
                <div>
                  <p className="font-semibold text-sm">{t}</p>
                  <p className="text-sm text-stone-600">{b}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      </div>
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
      <span className="block text-sm font-semibold">{label}</span>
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
