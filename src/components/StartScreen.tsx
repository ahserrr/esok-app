import { useState } from "react";
import { motion } from "motion/react";
import Avatar from "./Avatar";
import { DEMO_PERSONA } from "../lib/scenarios";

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
  onChallenge,
  onAsk,
  onOwnNumbers,
  onJudge,
}: {
  onChallenge: () => void;
  onAsk: () => void;
  onOwnNumbers: () => void;
  onJudge: () => void;
}) {
  const [agreed, setAgreed] = useState(false);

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

        {/* Right: start card */}
        <section className="card p-5 lg:col-start-2 lg:row-start-1 lg:row-span-2" aria-labelledby="start-title">
          <h2 id="start-title" className="text-2xl font-extrabold">Who's playing?</h2>
          <p className="text-sm text-stone-600">No name, phone number or account needed.</p>

          <div className="mt-4 rounded-xl border-2 border-ink p-3 flex gap-3 items-center">
            <span className="text-3xl" aria-hidden="true">🎓</span>
            <div className="flex-1">
              <p className="font-semibold">{DEMO_PERSONA.name}</p>
              <p className="text-xs text-stone-600">{DEMO_PERSONA.blurb}</p>
            </div>
            <span className="tag border-ink text-ink">Sample</span>
          </div>
          <button onClick={onOwnNumbers} className="mt-2 w-full rounded-xl border border-stone-300 p-3 text-left text-sm hover:bg-stone-50">
            <b>Use my own numbers instead</b>
            <span className="block text-stone-600">Set your income and costs, then play or ask.</span>
          </button>

          <label className="mt-4 flex gap-3 items-start rounded-xl border border-stone-300 p-3 text-sm cursor-pointer">
            <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-1 w-5 h-5 accent-accent-600" />
            <span>
              I understand this is a simulation. The shops and deals are fictional, nothing is bought, and only numbers are sent to the AI.
            </span>
          </label>
          <button
            onClick={onChallenge}
            disabled={!agreed}
            className="mt-3 w-full py-4 rounded-2xl bg-ink text-white font-semibold text-lg disabled:opacity-35"
          >
            Start the challenge (about 5 minutes) →
          </button>
          {!agreed && <p className="text-xs text-stone-600 mt-1">Tick the box above to start.</p>}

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
