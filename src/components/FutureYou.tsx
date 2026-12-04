import { useState, useRef } from "react";
import type { CheckResult, Settings } from "../types";
import { rm } from "../lib/calc";
import { fallbackMessage } from "../lib/fallback";
import Avatar from "./Avatar";

type Phase = "idle" | "loading" | "done" | "error";

export default function FutureYou({
  result,
  settings,
  onDecision,
}: {
  result: CheckResult;
  settings: Settings;
  onDecision: (d: "bought" | "saved" | "skipped") => void;
}) {
  const [msg, setMsg] = useState<string | null>(null);
  const [source, setSource] = useState<"ai" | "template" | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [speaking, setSpeaking] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const speakingRef = useRef(false);
  speakingRef.current = speaking;
  const age = 20 + 7;

  async function fetchMessage() {
    setPhase("loading");
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      const res = await fetch("/api/future-you", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          monthly: result.monthly,
          instalments: result.instalments,
          busiestMonth: result.busiestMonth,
          busiestDue: result.busiestDue,
          spare: result.spare,
          busiestPercent: result.busiestPercent,
          verdict: result.verdict,
          language: settings.language,
        }),
      });
      if (!res.ok) throw new Error("bad status");
      const data = await res.json();
      if (!data.message || typeof data.message !== "string") throw new Error("bad body");
      setMsg(data.message);
      setSource(data.source === "ai" ? "ai" : "template");
      setPhase("done");
    } catch {
      setMsg(fallbackMessage(result, settings.language, age));
      setSource("template");
      setPhase("done");
    } finally {
      clearTimeout(timer);
    }
  }

  function speak() {
    if (!msg) return;
    if (speaking) {
      audioRef.current?.pause();
      speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    setSpeaking(true);
    // Real voice first: ILMU TTS via serverless function.
    const audio = new Audio("/api/tts");
    audioRef.current = audio;
    fetch("/api/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: msg, voice: "coral" }),
    })
      .then((res) => {
        if (!res.ok) throw new Error("tts failed");
        return res.blob();
      })
      .then((blob) => {
        audio.src = URL.createObjectURL(blob);
        audio.onended = () => setSpeaking(false);
        audio.onerror = () => {
          browserSpeak();
          audioRef.current = null;
        };
        return audio.play();
      })
      .catch(() => {
        if (speakingRef.current) {
          audioRef.current = null;
          browserSpeak();
        }
      });
  }

  function browserSpeak() {
    const u = new SpeechSynthesisUtterance(msg!);
    u.lang = settings.language === "bm" ? "ms-MY" : "en-MY";
    u.rate = 0.95;
    u.onend = () => setSpeaking(false);
    u.onerror = () => setSpeaking(false);
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  }

  const verdictLabel = { fine: "Looks fine", tight: "A bit tight", risky: "Risky" }[result.verdict];
  const verdictColor = { fine: "bg-accent-100 text-accent-700", tight: "bg-amber-100 text-amber-700", risky: "bg-red-100 text-red-700" }[result.verdict];

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl p-4 shadow-sm">
        <div className="flex items-center gap-3">
          <Avatar />
          <div>
            <p className="font-semibold">Future You, age {age}</p>
            <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${verdictColor}`}>
              {verdictLabel} ·{" "}
              {result.busiestPercent >= 999
                ? "no spare money left"
                : `uses ${result.busiestPercent}% of your spare money`}
            </span>
          </div>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
          <Fact label="You pay every month" value={rm(result.monthly) + " × " + result.instalments + " months"} />
          <Fact label="Total you'll pay" value={rm(result.totalWithFee)} />
          <Fact
            label={"Month you'll owe the most (" + result.busiestMonth + ")"}
            value={rm(result.busiestDue) + " due"}
          />
          <Fact
            label="Money you have spare each month"
            value={rm(result.spare)}
          />
        </div>
      </div>

      {phase === "idle" && (
        <button
          onClick={fetchMessage}
          className="w-full py-4 rounded-2xl bg-accent-500 text-white font-semibold text-lg active:bg-accent-600"
        >
          🪄 Ask Future You
        </button>
      )}

      {phase === "loading" && (
        <div className="bg-white rounded-2xl p-4 shadow-sm text-center text-stone-500 animate-pulse">
          Future You is thinking…
        </div>
      )}

      {phase === "done" && msg && (
        <>
          <div className="bg-white rounded-2xl p-4 shadow-sm">
            <div className="flex items-start gap-3">
              <Avatar size={44} />
              <p className="text-[15px] leading-relaxed">{msg}</p>
            </div>
            {source === "template" && (
              <p className="mt-2 text-xs text-stone-400">(offline mode — template message)</p>
            )}
            <button
              onClick={speak}
              className="mt-3 w-full py-3 rounded-xl bg-stone-100 font-medium active:bg-stone-200"
            >
              {speaking ? "⏹ Stop" : "🔊 Read it out loud"}
            </button>
          </div>

          <div className="space-y-2">
            <p className="text-sm text-stone-500 text-center">What did you decide?</p>
            <div className="grid grid-cols-3 gap-2">
              <button onClick={() => onDecision("bought")} className="py-4 rounded-2xl bg-accent-500 text-white font-semibold active:bg-accent-600">Bought it</button>
              <button onClick={() => onDecision("saved")} className="py-4 rounded-2xl bg-amber-400 text-white font-semibold active:bg-amber-500">Saved first</button>
              <button onClick={() => onDecision("skipped")} className="py-4 rounded-2xl bg-stone-200 font-semibold active:bg-stone-300">Skipped</button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-stone-50 rounded-xl p-2">
      <p className="text-[11px] text-stone-400">{label}</p>
      <p className="font-semibold text-sm">{value}</p>
    </div>
  );
}
