import { useState, useRef, useEffect } from "react";
import type { CheckResult, LogEntry, Settings } from "../types";
import Avatar from "./Avatar";

type Msg = { role: "user" | "assistant"; content: string };

const STARTERS = [
  "Why is this a bad idea?",
  "What if I wait 2 weeks?",
  "How do I stop overspending?",
  "Is pay-later always bad?",
];

export default function ChatView({
  result,
  settings,
  log,
}: {
  result: CheckResult | null;
  settings: Settings;
  log: LogEntry[];
}) {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [messages, busy]);

  const lastChecked = log.find((e) => e.decision === null) ?? log[0] ?? null;
  const context: CheckResult | null = result ?? lastChecked?.result ?? null;

  async function send(question: string) {
    const q = question.trim();
    if (!q || busy) return;
    setInput("");
    const history = messages.slice(-12);
    setMessages([...messages, { role: "user", content: q }, { role: "assistant", content: "" }]);
    setBusy(true);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: q,
          history,
          language: settings.language,
          item: context?.item,
          monthly: context?.monthly,
          instalments: context?.instalments,
          busiestMonth: context?.busiestMonth,
          busiestDue: context?.busiestDue,
          spare: context?.spare,
          busiestPercent: context?.busiestPercent,
          verdict: context?.verdict,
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

  return (
    <div className="space-y-3">
      <div className="bg-white rounded-2xl p-4 shadow-sm flex items-center gap-3">
        <Avatar size={44} />
        <div>
          <p className="font-semibold">Chat with Future You</p>
          <p className="text-xs text-stone-500">
            {context ? `About: ${context.item} (${Math.round(context.busiestPercent) >= 999 ? "over" : Math.round(context.busiestPercent)}% of spare money)` : "Ask anything about money"}
          </p>
        </div>
      </div>

      <div ref={scrollRef} className="space-y-2 min-h-[40vh]">
        {messages.length === 0 && (
          <div className="bg-white rounded-2xl p-4 shadow-sm">
            <p className="text-sm text-stone-500 mb-3">
              Ask me anything lah — I've been where you are. 👇
            </p>
            <div className="flex flex-wrap gap-2">
              {STARTERS.map((s) => (
                <button
                  key={s}
                  onClick={() => send(s)}
                  className="px-3 py-2 rounded-full border border-stone-300 text-sm active:bg-stone-100"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}
        {messages.map((m, i) => (
          <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
            {m.role === "assistant" && <div className="mr-2 self-end"><Avatar size={28} /></div>}
            <div
              className={`max-w-[75%] px-3.5 py-2.5 rounded-2xl text-sm ${
                m.role === "user"
                  ? "bg-accent-500 text-white rounded-br-sm"
                  : m.content
                    ? "bg-white shadow-sm rounded-bl-sm"
                    : "bg-white shadow-sm rounded-bl-sm animate-pulse text-stone-400"
              }`}
            >
              {m.content || "…"}
            </div>
          </div>
        ))}
      </div>

      <div className="fixed bottom-16 inset-x-0 max-w-md mx-auto px-4 pb-1">
        <div className="flex gap-2">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && send(input)}
            placeholder="Type your question…"
            className="flex-1 border rounded-2xl px-4 py-3 text-base bg-white"
          />
          <button
            onClick={() => send(input)}
            disabled={busy || !input.trim()}
            className="px-5 rounded-2xl bg-accent-500 text-white font-semibold disabled:opacity-40"
          >
            ➤
          </button>
        </div>
      </div>
    </div>
  );
}
