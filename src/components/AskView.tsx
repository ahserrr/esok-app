import { useEffect, useRef, useState, type ReactNode } from "react";
import { motion } from "motion/react";
import type { CheckResult, Decision, Plan, Settings } from "../types";
import { checkBuy, rm } from "../lib/calc";
import { fallbackMessage } from "../lib/fallback";
import { useSpeech } from "../lib/useSpeech";
import { pickRoast, roastLevel } from "../lib/roast";
import Avatar from "./Avatar";

const INSTALMENTS = [3, 6, 12] as const;
const AGE = 27;

const STARTERS_AFTER_CHECK = [
  "Why is this a bad idea?",
  "What if I wait 2 weeks?",
  "Is a shorter plan better?",
];
const STARTERS_GENERAL = [
  "How do I stop overspending?",
  "Is pay-later always bad?",
  "How much should I save each month?",
];

type ChatMsg = { role: "user" | "assistant"; content: string };

const DECISION_LABEL: Record<Decision, string> = {
  bought: "Bought it",
  saved: "Saved first",
  skipped: "Skipped",
};

/**
 * One place to talk to Future You: run a "Should I buy this?" check, hear
 * Future You's verdict, log what you decided, then keep chatting — all on one
 * screen. Stays mounted while you switch tabs, so nothing is lost.
 */
export default function AskView({
  plans,
  settings,
  setPlans,
  onChecked,
  onDecision,
  goToSettings,
}: {
  plans: Plan[];
  settings: Settings;
  setPlans: (p: Plan[]) => void;
  onChecked: (r: CheckResult) => void;
  onDecision: (d: Decision) => void;
  goToSettings: () => void;
}) {
  // check form
  const [item, setItem] = useState("");
  const [price, setPrice] = useState("");
  const [instalments, setInstalments] = useState<3 | 6 | 12>(3);
  const [fee, setFee] = useState("");

  // check result + Future You's verdict message
  const [result, setResult] = useState<CheckResult | null>(null);
  const [verdictMsg, setVerdictMsg] = useState<string | null>(null);
  const [verdictSource, setVerdictSource] = useState<"ai" | "template" | null>(null);
  const [thinking, setThinking] = useState(false);
  const [decision, setDecision] = useState<Decision | null>(null);

  // chat
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);

  const { speaking, toggle: toggleSpeak, stop: stopSpeak } = useSpeech(settings.language);
  const resultRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const requestId = useRef(0);

  const priceNum = Number(price);
  const feeNum = fee ? Number(fee) : 0;
  const priceError = price !== "" && !(priceNum > 0) ? "Price must be more than RM0." : null;
  const feeError = fee !== "" && (!(feeNum >= 0) || feeNum > 50) ? "Fee should be between 0% and 50%." : null;
  const valid = item.trim().length > 0 && priceNum > 0 && !feeError;
  const noIncome = settings.takeHome <= 0;

  useEffect(() => {
    if (messages.length) bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages]);

  async function runCheck() {
    const r = checkBuy(
      { item: item.trim(), price: priceNum, instalments, feePercent: feeNum || undefined },
      plans,
      settings,
    );
    stopSpeak();
    setResult(r);
    setDecision(null);
    setMessages([]);
    setVerdictMsg(null);
    onChecked(r);
    requestAnimationFrame(() => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    await fetchVerdict(r);
  }

  async function fetchVerdict(r: CheckResult) {
    const id = ++requestId.current;
    setThinking(true);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    let msg: string;
    let source: "ai" | "template";
    try {
      const res = await fetch("/api/future-you", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          monthly: r.monthly,
          instalments: r.instalments,
          busiestMonth: r.busiestMonth,
          busiestDue: r.busiestDue,
          spare: r.spare,
          busiestPercent: r.busiestPercent,
          verdict: r.verdict,
          language: settings.language,
          roast: settings.roast,
        }),
      });
      if (!res.ok) throw new Error("bad status");
      const data = await res.json();
      if (!data.message || typeof data.message !== "string") throw new Error("bad body");
      source = data.source === "ai" ? "ai" : "template";
      const level = settings.roast ? roastLevel(r.busiestPercent, r.verdict) : null;
      // The AI writes its own roast; offline templates get one of ours.
      msg = source === "template" && level ? pickRoast(settings.language, level) + " " + data.message : data.message;
    } catch {
      const level = settings.roast ? roastLevel(r.busiestPercent, r.verdict) : null;
      msg = (level ? pickRoast(settings.language, level) + " " : "") + fallbackMessage(r, settings.language, AGE);
      source = "template";
    } finally {
      clearTimeout(timer);
    }
    if (id !== requestId.current) return; // a newer check started
    setVerdictMsg(msg);
    setVerdictSource(source);
    setThinking(false);
  }

  function decide(d: Decision) {
    if (!result || decision) return;
    if (d === "bought") {
      setPlans([
        ...plans,
        {
          id: Math.random().toString(36).slice(2),
          app: result.item,
          monthly: result.monthly,
          monthsLeft: result.instalments,
          dueDay: Math.min(28, new Date().getDate()),
        },
      ]);
    }
    setDecision(d);
    onDecision(d);
  }

  async function send(question: string) {
    const q = question.trim();
    if (!q || busy) return;
    setInput("");
    const history = messages.filter((m) => m.content).slice(-12);
    setMessages([...messages, { role: "user", content: q }, { role: "assistant", content: "" }]);
    setBusy(true);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // Only numbers go to the AI — never the item name.
        body: JSON.stringify({
          question: q,
          history,
          language: settings.language,
          monthly: result?.monthly,
          instalments: result?.instalments,
          busiestMonth: result?.busiestMonth,
          busiestDue: result?.busiestDue,
          spare: result?.spare ?? Math.max(0, settings.takeHome - settings.fixedCosts),
          busiestPercent: result?.busiestPercent,
          verdict: result?.verdict,
          roast: settings.roast,
        }),
      });
      const data = await res.json();
      const reply = typeof data.reply === "string" ? data.reply : "Sorry, I zoned out for a sec. Ask me again?";
      setMessages((m) => [...m.slice(0, -1), { role: "assistant", content: reply }]);
    } catch {
      setMessages((m) => [
        ...m.slice(0, -1),
        { role: "assistant", content: "Eh, my connection dropped. Try again in a bit, ok?" },
      ]);
    } finally {
      setBusy(false);
    }
  }

  const verdictLabel = result ? { fine: "Looks fine", tight: "A bit tight", risky: "Risky" }[result.verdict] : "";
  const verdictColor = result
    ? { fine: "bg-accent-100 text-accent-700", tight: "bg-amber-100 text-amber-800", risky: "bg-red-100 text-red-700" }[result.verdict]
    : "";
  const starters = result ? STARTERS_AFTER_CHECK : STARTERS_GENERAL;
  const mood = thinking || busy ? "thinking" : speaking ? "talking" : "idle";
  const roasting = !!result && settings.roast && roastLevel(result.busiestPercent, result.verdict) !== null;

  return (
    <div className="space-y-4 pb-20">
      {/* 1. Check form */}
      <section className="bg-white rounded-2xl p-4 shadow-sm space-y-3" aria-labelledby="check-title">
        <h2 id="check-title" className="font-semibold">Should I buy this?</h2>
        <Field label="What is it?">
          <input
            value={item}
            onChange={(e) => setItem(e.target.value)}
            placeholder="e.g. AirPods"
            maxLength={40}
            className="w-full border rounded-xl px-3 py-3 text-lg"
          />
        </Field>
        <Field label="Price (RM)" error={priceError}>
          <input
            type="number" inputMode="decimal" min={0}
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            placeholder="e.g. 899"
            className="w-full border rounded-xl px-3 py-3 text-lg"
          />
        </Field>
        <div role="group" aria-labelledby="inst-label">
          <p id="inst-label" className="text-sm text-stone-600 mb-1">Instalments</p>
          <div className="grid grid-cols-3 gap-2">
            {INSTALMENTS.map((n) => (
              <button
                key={n}
                onClick={() => setInstalments(n)}
                aria-pressed={instalments === n}
                className={`py-3 rounded-xl font-semibold border ${
                  instalments === n ? "bg-accent-600 text-white border-accent-600" : "border-stone-300"
                }`}
              >
                {n} mo
              </button>
            ))}
          </div>
        </div>
        <Field label="Processing fee % (optional)" error={feeError}>
          <input
            type="number" inputMode="decimal" min={0} max={50}
            value={fee}
            onChange={(e) => setFee(e.target.value)}
            placeholder="e.g. 4"
            className="w-full border rounded-xl px-3 py-3 text-lg"
          />
        </Field>
        {noIncome && (
          <p className="text-sm text-amber-800 bg-amber-50 rounded-xl p-3">
            Future You needs your monthly money first.{" "}
            <button onClick={goToSettings} className="font-semibold underline">Open Settings</button>
          </p>
        )}
        <button
          disabled={!valid || thinking}
          onClick={runCheck}
          className="w-full py-4 rounded-2xl bg-accent-600 text-white font-semibold text-lg disabled:opacity-40 active:bg-accent-700"
        >
          {result ? "Check again" : "Ask Future You"}
        </button>
      </section>

      {/* 2. Result numbers */}
      {result && (
        <section ref={resultRef} className="bg-white rounded-2xl p-4 shadow-sm scroll-mt-4" aria-live="polite">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="font-semibold">{result.item}</p>
            <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${verdictColor}`}>
              {verdictLabel} ·{" "}
              {result.busiestPercent >= 999 ? "no spare money left" : `uses ${result.busiestPercent}% of your spare money`}
            </span>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
            <Fact label="You pay every month" value={rm(result.monthly) + " × " + result.instalments} />
            <Fact label="Total you'll pay" value={rm(result.totalWithFee)} />
            <Fact label={`Most you'll owe in a month (${result.busiestMonth})`} value={rm(result.busiestDue)} />
            <Fact label="Your spare money each month" value={rm(result.spare)} />
          </div>
        </section>
      )}

      {/* 3. Conversation with Future You */}
      {(result || messages.length > 0) && (
        <section className="space-y-2" aria-label="Conversation with Future You" aria-live="polite">
          {result && (
            <Bubble mood={thinking ? "thinking" : speaking ? "talking" : "idle"}>
              {thinking || !verdictMsg ? (
                <ThinkingDots />
              ) : (
                <>
                  {roasting && (
                    <span className="inline-block mb-1 px-2 py-0.5 rounded-full bg-orange-100 text-orange-800 text-xs font-semibold">
                      🔥 Roast mode
                    </span>
                  )}
                  <p className="leading-relaxed">{verdictMsg}</p>
                  {verdictSource === "template" && (
                    <p className="mt-1 text-xs text-stone-500">(offline mode — template message)</p>
                  )}
                  <button
                    onClick={() => toggleSpeak(verdictMsg)}
                    className="mt-2 px-3 py-1.5 rounded-full bg-stone-100 text-sm font-medium active:bg-stone-200"
                  >
                    {speaking ? "⏹ Stop" : "🔊 Read it out loud"}
                  </button>
                </>
              )}
            </Bubble>
          )}

          {result && verdictMsg && !thinking && (
            <div className="pl-10 space-y-2">
              <p className="text-sm text-stone-600">What did you decide?</p>
              <div className="grid grid-cols-3 gap-2">
                {(["bought", "saved", "skipped"] as const).map((d) => (
                  <button
                    key={d}
                    onClick={() => decide(d)}
                    disabled={decision !== null}
                    aria-pressed={decision === d}
                    className={`py-3 rounded-2xl font-semibold text-sm transition ${
                      decision === null
                        ? d === "bought"
                          ? "bg-accent-600 text-white"
                          : d === "saved"
                            ? "bg-amber-400 text-stone-900"
                            : "bg-stone-200"
                        : decision === d
                          ? "bg-stone-900 text-white"
                          : "bg-stone-100 text-stone-400"
                    }`}
                  >
                    {DECISION_LABEL[d]}
                  </button>
                ))}
              </div>
              {decision && (
                <p className="text-sm text-accent-700 font-medium">
                  ✓ Logged as “{DECISION_LABEL[decision]}”.{decision === "bought" ? " Added to your Plans." : " Nice one."}
                </p>
              )}
            </div>
          )}

          {messages.map((m, i) =>
            m.role === "user" ? (
              <div key={i} className="flex justify-end">
                <div className="max-w-[80%] px-3.5 py-2.5 rounded-2xl rounded-br-sm bg-accent-600 text-white text-sm">
                  {m.content}
                </div>
              </div>
            ) : (
              <Bubble key={i} mood={!m.content ? "thinking" : "idle"} small>
                {m.content ? m.content : <ThinkingDots />}
              </Bubble>
            ),
          )}
        </section>
      )}

      {/* 4. Keep talking */}
      <section className="bg-white rounded-2xl p-4 shadow-sm">
        <div className="flex items-center gap-3 mb-3">
          <Avatar size={36} animated mood={mood} />
          <p className="text-sm text-stone-600">
            {result ? "Got questions about this? Ask me anything." : "Or just ask me anything about money — I've been where you are."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {starters.map((s) => (
            <button
              key={s}
              onClick={() => send(s)}
              disabled={busy}
              className="px-3 py-2 rounded-full border border-stone-300 text-sm active:bg-stone-100 disabled:opacity-50"
            >
              {s}
            </button>
          ))}
        </div>
      </section>
      <div ref={bottomRef} />

      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
        className="fixed inset-x-0 max-w-md mx-auto px-4 pb-2 pt-2 bg-gradient-to-t from-stone-50 via-stone-50 to-transparent z-30"
        style={{ bottom: "calc(4rem + env(safe-area-inset-bottom))" }}
      >
        <div className="flex gap-2">
          <label htmlFor="chat-input" className="sr-only">Ask Future You a question</label>
          <input
            id="chat-input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Type your question…"
            maxLength={300}
            className="flex-1 border rounded-2xl px-4 py-3 text-base bg-white"
          />
          <button
            type="submit"
            disabled={busy || !input.trim()}
            aria-label="Send question"
            className="px-5 rounded-2xl bg-accent-600 text-white font-semibold disabled:opacity-40"
          >
            ➤
          </button>
        </div>
      </form>
    </div>
  );
}

function Field({ label, error, children }: { label: string; error?: string | null; children: ReactNode }) {
  return (
    <label className="block text-sm text-stone-600">
      {label}
      <div className="mt-1">{children}</div>
      {error && <span className="block mt-1 text-sm text-red-700">{error}</span>}
    </label>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-stone-50 rounded-xl p-2">
      <p className="text-[11px] text-stone-600">{label}</p>
      <p className="font-semibold text-sm">{value}</p>
    </div>
  );
}

function Bubble({
  children,
  mood,
  small = false,
}: {
  children: ReactNode;
  mood: "idle" | "thinking" | "talking";
  small?: boolean;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="flex items-end gap-2"
    >
      <Avatar size={small ? 32 : 40} animated mood={mood} />
      <div className={`max-w-[85%] bg-white shadow-sm rounded-2xl rounded-bl-sm px-3.5 py-2.5 ${small ? "text-sm" : "text-[15px]"}`}>
        {children}
      </div>
    </motion.div>
  );
}

function ThinkingDots() {
  return (
    <span className="inline-flex gap-1 py-1" role="status" aria-label="Future You is thinking">
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          className="w-2 h-2 rounded-full bg-stone-400"
          animate={{ y: [0, -4, 0], opacity: [0.5, 1, 0.5] }}
          transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.15 }}
        />
      ))}
    </span>
  );
}
