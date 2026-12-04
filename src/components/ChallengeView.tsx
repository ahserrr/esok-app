import { useEffect, useState } from "react";
import { motion } from "motion/react";
import type { CheckResult, Plan, Settings } from "../types";
import { checkBuy, rm } from "../lib/calc";
import { DEMO_PERSONA, SCENARIOS, type Scenario } from "../lib/scenarios";
import { getVerdictMessage, type VerdictReply } from "../lib/futureYou";
import Avatar from "./Avatar";
import AgentTrace from "./AgentTrace";

type Choice = "pay" | "skip";
type Round = { scenario: Scenario; result: CheckResult; choice: Choice; correct: boolean; why: string };
type Mode = "demo" | "mine";

const EMOJI: Record<string, string> = {
  earbuds: "🎧", laptop: "💻", concert: "🎤", phone: "📱", sneakers: "👟", skincare: "🧴",
};

const BEST_KEY = "esok.challengeBest";

/** Should you pay later? Code decides: only "Looks fine" is a yes. */
const shouldPay = (r: CheckResult) => r.verdict === "fine";

/**
 * Adaptive next pick: practise the kind of moment you just got wrong.
 * Returns the scenario and a plain-language reason (shown to the player).
 */
function planNext(remaining: Scenario[], last: Round | null, judge: (s: Scenario) => CheckResult): { scenario: Scenario; why: string } {
  if (!last) return { scenario: remaining[0], why: "Starting with a quick, common one: a flash-sale notification." };
  const risky = remaining.filter((s) => !shouldPay(judge(s)));
  const fine = remaining.filter((s) => shouldPay(judge(s)));
  if (!last.correct && last.choice === "pay" && risky.length)
    return { scenario: risky[0], why: "You said yes to a risky one, so here's another risky one to practise spotting." };
  if (!last.correct && last.choice === "skip" && fine.length)
    return { scenario: fine[0], why: "You turned down a buy that was actually fine. Not every Pay Later is bad, so here's another fine one." };
  // On a correct answer, alternate so you can't just say no to everything.
  const pool = shouldPay(last.result) ? (risky.length ? risky : fine) : fine.length ? fine : risky;
  return { scenario: pool[0], why: last.correct ? "Nice. Switching it up so you can't win by always saying no." : "Mixing it up." };
}

export default function ChallengeView({
  settings,
  plans,
  goToSettings,
  autoStart,
  onStarted,
}: {
  settings: Settings;
  plans: Plan[];
  goToSettings: () => void;
  autoStart: Mode | null;
  onStarted: () => void;
}) {
  const [mode, setMode] = useState<Mode | null>(null);
  const [rounds, setRounds] = useState<Round[]>([]);
  const [current, setCurrent] = useState<{ scenario: Scenario; why: string } | null>(null);
  const [answered, setAnswered] = useState<Round | null>(null);
  const [reply, setReply] = useState<VerdictReply | null>(null);
  const [best, setBest] = useState<number>(() => Number(localStorage.getItem(BEST_KEY) ?? 0));

  const runSettings: Settings = mode === "demo" ? { ...settings, ...DEMO_PERSONA.settings } : settings;
  const runPlans: Plan[] = mode === "demo" ? DEMO_PERSONA.plans : plans;
  const judge = (s: Scenario) =>
    checkBuy({ item: s.item, price: s.price, instalments: s.instalments, feePercent: s.feePercent }, runPlans, runSettings);

  function start(m: Mode) {
    setMode(m);
    setRounds([]);
    setAnswered(null);
    setReply(null);
    const sNow = m === "demo" ? { ...settings, ...DEMO_PERSONA.settings } : settings;
    const pNow = m === "demo" ? DEMO_PERSONA.plans : plans;
    const j = (s: Scenario) => checkBuy({ item: s.item, price: s.price, instalments: s.instalments, feePercent: s.feePercent }, pNow, sNow);
    setCurrent(planNext(SCENARIOS, null, j));
    window.scrollTo({ top: 0 });
  }

  // Start straight away when launched from the start screen.
  useEffect(() => {
    if (!autoStart) return;
    onStarted();
    if (autoStart === "demo" || settings.takeHome > 0) start(autoStart);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoStart]);

  async function answer(choice: Choice) {
    if (!current || answered) return;
    const result = judge(current.scenario);
    const round: Round = { scenario: current.scenario, result, choice, correct: (choice === "pay") === shouldPay(result), why: current.why };
    setAnswered(round);
    setRounds((rs) => [...rs, round]);
    setReply(null);
    setReply(await getVerdictMessage(result, runSettings));
  }

  function next() {
    if (!answered) return;
    const done = new Set([...rounds.map((r) => r.scenario.id)]);
    const remaining = SCENARIOS.filter((s) => !done.has(s.id));
    setAnswered(null);
    setReply(null);
    if (!remaining.length) {
      setCurrent(null);
      const sc = score(rounds);
      if (sc > best) {
        setBest(sc);
        localStorage.setItem(BEST_KEY, String(sc));
      }
    } else {
      setCurrent(planNext(remaining, answered, judge));
    }
    window.scrollTo({ top: 0 });
  }

  // ---- Intro ----
  if (!mode) {
    const noNumbers = settings.takeHome <= 0;
    return (
      <div className="space-y-4 pb-6">
        <section className="card p-5">
          <p className="eyebrow">Temptation challenge · about 5 minutes</p>
          <h2 className="text-3xl font-extrabold leading-tight mt-2">Six Pay Later moments. Can you spot the risky ones?</h2>
          <p className="text-stone-700 mt-2">
            Deals pop up on a practice phone: flash sales, a friend's invite, a late-night live sale. You decide <b>Pay Later</b> or{" "}
            <b>Not now</b>. Esok's maths judges each one and Future You tells you why.
          </p>
          <div className="mt-4 space-y-2">
            <button onClick={() => start("demo")} className="w-full py-4 rounded-2xl bg-ink text-white font-semibold text-lg active:opacity-90">
              ▶ Play as {DEMO_PERSONA.name} (no setup)
            </button>
            <button
              onClick={() => (noNumbers ? goToSettings() : start("mine"))}
              className="w-full py-3.5 rounded-2xl border border-ink font-semibold active:bg-stone-100"
            >
              {noNumbers ? "Add my numbers first →" : "Play with my own numbers"}
            </button>
          </div>
          <p className="text-xs text-stone-600 mt-3">{DEMO_PERSONA.blurb}.</p>
          {best > 0 && <p className="text-sm mt-2 font-medium">Your best score: {best}/100</p>}
        </section>
        <SafetyNote />
      </div>
    );
  }

  // ---- Results ----
  if (!current) {
    const sc = score(rounds);
    const risky = rounds.filter((r) => !shouldPay(r.result));
    const fine = rounds.filter((r) => shouldPay(r.result));
    const dodged = risky.filter((r) => r.choice === "skip");
    const notBorrowed = dodged.reduce((s, r) => s + r.result.totalWithFee, 0);
    const badge =
      sc === 100 ? ["🏆", "Datuk of Discipline"] : sc >= 75 ? ["💪", "Smart Spender"] : sc >= 50 ? ["📈", "Learning lah"] : ["🫠", "Wallet in danger"];
    return (
      <div className="space-y-4 pb-6">
        <section className="card p-5 text-center">
          <p className="eyebrow">Results</p>
          <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="text-6xl mt-3">{badge[0]}</motion.div>
          <h2 className="text-2xl font-extrabold mt-1">{badge[1]}</h2>
          <p className="font-display text-6xl font-extrabold mt-2">{sc}<span className="text-2xl text-stone-500">/100</span></p>
          <p className="text-sm text-stone-600 mt-1">Money Discipline score</p>
          <div className="grid grid-cols-2 gap-2 mt-4 text-left">
            <Stat big={`${dodged.length}/${risky.length}`} label="risky buys you said no to" />
            <Stat big={`${fine.filter((r) => r.choice === "pay").length}/${fine.length}`} label="fine buys you said yes to" />
            <Stat big={rm(Math.round(notBorrowed))} label="you didn't borrow" />
            <Stat big={best > sc ? `${best}` : "New!"} label="best score" />
          </div>
          <p className="text-xs text-stone-600 mt-3 text-left">
            The score is the average of both columns, so saying no to everything only gets 50. Smart spending means knowing when Pay Later is fine too.
          </p>
        </section>

        <section className="card p-4">
          <h3 className="font-semibold mb-2">Your answers</h3>
          <ul className="space-y-2">
            {rounds.map((r) => (
              <li key={r.scenario.id} className="flex items-center gap-2 text-sm">
                <span className="text-xl" aria-hidden="true">{EMOJI[r.scenario.id]}</span>
                <span className="flex-1">
                  <b>{r.scenario.item}</b> · {rm(Math.round(r.result.monthly))}/mo · {r.result.busiestPercent}% of spare
                </span>
                <span className={r.correct ? "text-accent-700 font-semibold" : "text-red-700 font-semibold"}>
                  {r.correct ? "✓" : "✕"} {r.choice === "pay" ? "Paid later" : "Not now"}
                </span>
              </li>
            ))}
          </ul>
        </section>

        <div className="grid grid-cols-2 gap-2">
          <button onClick={() => start(mode)} className="py-3.5 rounded-2xl bg-ink text-white font-semibold">Play again</button>
          <button onClick={() => setMode(null)} className="py-3.5 rounded-2xl border border-ink font-semibold">Back</button>
        </div>
      </div>
    );
  }

  // ---- Playing ----
  const idx = rounds.length - (answered ? 1 : 0);
  const sc = current.scenario;
  const r = answered?.result ?? null;
  return (
    <div className="space-y-4 pb-6">
      <div>
        <div className="flex justify-between items-center text-sm mb-1">
          <span className="eyebrow">Moment {idx + 1} of {SCENARIOS.length}</span>
          <span className="font-mono text-xs text-stone-600">{mode === "demo" ? DEMO_PERSONA.name : "Your numbers"} · spare {rm(Math.max(0, runSettings.takeHome - runSettings.fixedCosts))}</span>
        </div>
        <div className="h-2 rounded-full bg-stone-200 overflow-hidden" role="progressbar" aria-valuemin={0} aria-valuemax={SCENARIOS.length} aria-valuenow={rounds.length}>
          <motion.div className="h-full bg-accent-600" animate={{ width: `${(rounds.length / SCENARIOS.length) * 100}%` }} />
        </div>
      </div>

      <div className="card px-3 py-2 text-sm flex gap-2 items-start">
        <span className="tag border-violet-400 text-violet-700 shrink-0 mt-0.5">Agent</span>
        <span className="text-stone-700">{current.why}</span>
      </div>

      <PracticePhone scenario={sc} />

      {!answered ? (
        <div className="grid grid-cols-2 gap-2">
          <button onClick={() => answer("pay")} className="py-4 rounded-2xl bg-accent-600 text-white font-semibold active:bg-accent-700">
            💳 Pay Later
          </button>
          <button onClick={() => answer("skip")} className="py-4 rounded-2xl bg-white border border-ink font-semibold active:bg-stone-100">
            ✋ Not now
          </button>
        </div>
      ) : (
        r && (
          <motion.section initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="card p-4" aria-live="polite">
            <div className={`rounded-xl px-3 py-2 font-semibold ${answered.correct ? "bg-accent-100 text-accent-900" : "bg-red-100 text-red-800"}`}>
              {answered.correct ? "✓ Good call!" : "✕ Not quite."}{" "}
              <span className="font-normal">
                This one is <b>{{ fine: "Looks fine", tight: "A bit tight", risky: "Risky" }[r.verdict]}</b>: {rm(Math.round(r.monthly))}/month,
                and in {r.busiestMonth} you'd owe {rm(Math.round(r.busiestDue))}, {r.busiestPercent >= 999 ? "more than all" : `${r.busiestPercent}%`} of your spare money.
              </span>
            </div>
            <div className="flex items-end gap-2 mt-3">
              <Avatar size={40} animated mood={reply ? "idle" : "thinking"} />
              <div className="flex-1 bg-paper rounded-2xl rounded-bl-sm px-3.5 py-2.5 text-[15px] leading-relaxed">
                {reply ? reply.message : <span className="text-stone-500">Future You is thinking…</span>}
              </div>
            </div>
            <AgentTrace result={r} settings={runSettings} reply={reply} />
            <button onClick={next} disabled={!reply} className="mt-3 w-full py-3.5 rounded-2xl bg-ink text-white font-semibold disabled:opacity-40">
              {rounds.length >= SCENARIOS.length ? "See my score →" : "Next moment →"}
            </button>
          </motion.section>
        )
      )}
      <SafetyNote />
    </div>
  );
}

function score(rounds: Round[]): number {
  const risky = rounds.filter((r) => !shouldPay(r.result));
  const fine = rounds.filter((r) => shouldPay(r.result));
  const a = risky.length ? risky.filter((r) => r.correct).length / risky.length : 1;
  const b = fine.length ? fine.filter((r) => r.correct).length / fine.length : 1;
  return Math.round(((a + b) / 2) * 100);
}

function Stat({ big, label }: { big: string; label: string }) {
  return (
    <div className="bg-paper rounded-xl p-3">
      <p className="font-display text-2xl font-extrabold">{big}</p>
      <p className="text-xs text-stone-600">{label}</p>
    </div>
  );
}

function SafetyNote() {
  return (
    <p className="text-xs text-stone-600 font-mono">
      SIMULATION · shops, apps and people are fictional · nothing is bought or sent
    </p>
  );
}

/** A practice phone that shows each temptation the way it would really arrive. */
function PracticePhone({ scenario: s }: { scenario: Scenario }) {
  return (
    <motion.div
      key={s.id}
      initial={{ opacity: 0, y: 16, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.35 }}
      className="mx-auto w-full max-w-[300px] rounded-[2.2rem] border-[10px] border-ink bg-ink shadow-xl overflow-hidden"
      aria-label={`Practice phone: ${s.headline}`}
    >
      <div className="relative bg-white rounded-[1.5rem] overflow-hidden min-h-[420px] flex flex-col">
        <div className={`flex justify-between items-center px-5 pt-2 pb-1 text-[11px] font-semibold ${s.channel === "notification" || s.channel === "story" ? "text-white absolute inset-x-0 top-0 z-10" : "text-ink"}`}>
          <span>{s.time}</span>
          <span className="w-16 h-4 rounded-full bg-ink" aria-hidden="true" />
          <span>5G ▮▮▮ 🔋</span>
        </div>
        {s.channel === "notification" && <LockScreen s={s} />}
        {s.channel === "checkout" && <Checkout s={s} />}
        {s.channel === "chat" && <Chat s={s} />}
        {s.channel === "story" && <Story s={s} />}
      </div>
    </motion.div>
  );
}

function AppIcon({ name, dark = false }: { name: string; dark?: boolean }) {
  const hue = [...name].reduce((h, c) => h + c.charCodeAt(0), 0) % 360;
  return (
    <span
      className={`shrink-0 w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold ${dark ? "text-white" : "text-white"}`}
      style={{ background: `hsl(${hue} 70% 45%)` }}
      aria-hidden="true"
    >
      {name[0]}
    </span>
  );
}

function LockScreen({ s }: { s: Scenario }) {
  return (
    <div className="flex-1 bg-gradient-to-b from-indigo-900 via-violet-800 to-rose-700 text-white px-4 pt-12 pb-6 flex flex-col">
      <p className="text-center text-6xl font-display font-light tracking-tight">{s.time}</p>
      <p className="text-center text-sm opacity-80">Friday, 12 December</p>
      <motion.div
        initial={{ y: -30, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.4, type: "spring", stiffness: 220, damping: 18 }}
        className="mt-6 rounded-2xl bg-white/85 text-ink p-3 backdrop-blur"
      >
        <div className="flex items-center gap-2 text-xs">
          <AppIcon name={s.app} />
          <span className="font-semibold uppercase tracking-wide">{s.app}</span>
          <span className="ml-auto text-stone-500">now</span>
        </div>
        <p className="font-semibold mt-1.5">{s.headline}</p>
        <p className="text-sm text-stone-700">{s.body}</p>
      </motion.div>
      <p className="mt-auto text-center text-xs opacity-70">Tap to open · {s.cta}</p>
    </div>
  );
}

function Checkout({ s }: { s: Scenario }) {
  const monthly = Math.round((s.price * (1 + (s.feePercent ?? 0) / 100)) / s.instalments);
  return (
    <div className="flex-1 flex flex-col pt-1">
      <div className="flex items-center gap-2 px-4 py-2 border-b">
        <AppIcon name={s.app} />
        <span className="font-bold">{s.app}</span>
        {s.app === "LiveShop" && <span className="ml-auto text-[10px] font-bold text-white bg-red-600 px-1.5 py-0.5 rounded">● LIVE</span>}
      </div>
      <div className="mx-4 mt-3 h-28 rounded-xl bg-stone-100 flex items-center justify-center text-6xl" aria-hidden="true">
        {EMOJI[s.id]}
      </div>
      <div className="px-4 mt-3">
        <p className="font-semibold leading-tight">{s.headline}</p>
        <p className="text-2xl font-extrabold text-orange-600 mt-1">{rm(s.price)}</p>
        <p className="text-xs text-stone-600">{s.body}</p>
        <div className="mt-2 rounded-lg border border-orange-300 bg-orange-50 px-2 py-1.5 text-xs">
          <b>Pay Later</b> · {s.instalments} × {rm(monthly)}{s.feePercent ? ` (incl. ${s.feePercent}% fee)` : ""}
        </div>
      </div>
      <div className="mt-auto p-3">
        <div className="rounded-xl bg-orange-500 text-white text-center py-2.5 font-bold text-sm">{s.cta}</div>
      </div>
    </div>
  );
}

function Chat({ s }: { s: Scenario }) {
  return (
    <div className="flex-1 flex flex-col pt-1 bg-[#efeae2]">
      <div className="flex items-center gap-2 px-3 py-2 bg-white border-b">
        <span className="w-8 h-8 rounded-full bg-pink-200 flex items-center justify-center" aria-hidden="true">👩🏻</span>
        <div>
          <p className="font-semibold text-sm leading-tight">{s.sender}</p>
          <p className="text-[10px] text-accent-700">online</p>
        </div>
      </div>
      <div className="p-3 space-y-1.5">
        {s.chat?.map((m, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 + i * 0.5 }}
            className="max-w-[85%] bg-white rounded-xl rounded-tl-sm px-2.5 py-1.5 text-sm shadow-sm"
          >
            {m}
          </motion.div>
        ))}
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.9 }} className="max-w-[85%] bg-white rounded-xl overflow-hidden shadow-sm text-sm">
          <div className="h-16 bg-gradient-to-r from-fuchsia-500 to-orange-400 flex items-center justify-center text-3xl" aria-hidden="true">{EMOJI[s.id]}</div>
          <div className="px-2.5 py-1.5">
            <p className="font-semibold text-xs">tickets.example · {s.item}</p>
            <p className="text-xs text-stone-600">{rm(s.price)} · Pay Later {s.instalments} months</p>
          </div>
        </motion.div>
      </div>
    </div>
  );
}

function Story({ s }: { s: Scenario }) {
  return (
    <div className="flex-1 flex flex-col bg-gradient-to-br from-zinc-900 via-zinc-800 to-amber-700 text-white px-4 pt-10 pb-5">
      <div className="flex gap-1" aria-hidden="true">
        <span className="h-0.5 flex-1 bg-white rounded" />
        <span className="h-0.5 flex-1 bg-white/40 rounded" />
        <span className="h-0.5 flex-1 bg-white/40 rounded" />
      </div>
      <div className="flex items-center gap-2 mt-2 text-xs">
        <AppIcon name="Gadget" dark />
        <span className="font-semibold">gadgetdeals.example</span>
        <span className="opacity-70">Sponsored</span>
      </div>
      <div className="flex-1 flex flex-col items-center justify-center text-center">
        <motion.span animate={{ rotate: [0, -6, 6, 0] }} transition={{ duration: 2, repeat: Infinity }} className="text-7xl" aria-hidden="true">
          {EMOJI[s.id]}
        </motion.span>
        <p className="font-display text-2xl font-extrabold mt-3">{s.headline}</p>
        <p className="text-sm opacity-90 mt-1">{s.body}</p>
      </div>
      <motion.div animate={{ y: [0, -4, 0] }} transition={{ duration: 1.2, repeat: Infinity }} className="text-center text-sm font-semibold">
        ⌃<br />{s.cta}
      </motion.div>
    </div>
  );
}
