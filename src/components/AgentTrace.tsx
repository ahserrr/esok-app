import type { CheckResult, Settings } from "../types";
import type { VerdictReply } from "../lib/futureYou";
import { rm } from "../lib/calc";
import { roastLevel } from "../lib/roast";

type Kind = "code" | "ai" | "gate";
type Status = "done" | "running" | "waiting" | "fallback" | "blocked";

const KIND_LABEL: Record<Kind, string> = { code: "Code", ai: "AI · ILMU", gate: "Safety gate" };
const KIND_STYLE: Record<Kind, string> = {
  code: "border-stone-400 text-stone-700",
  ai: "border-violet-400 text-violet-700",
  gate: "border-amber-500 text-amber-800",
};
const STATUS_ICON: Record<Status, string> = { done: "✓", running: "…", waiting: "○", fallback: "↺", blocked: "✕" };
const LANG: Record<Settings["language"], string> = { en: "English", bm: "Bahasa Melayu", manglish: "Manglish" };

/**
 * "Watch Future You think": every step from your numbers to the message,
 * with what each step is allowed to do. Code decides; the AI only explains.
 */
export default function AgentTrace({
  result,
  settings,
  reply,
  open = false,
}: {
  result: CheckResult;
  settings: Settings;
  reply: VerdictReply | null; // null while the AI is working
  open?: boolean;
}) {
  const pct = result.busiestPercent >= 999 ? "over 100" : String(result.busiestPercent);
  const rule = result.verdict === "fine" ? "≤ 25% → Looks fine" : result.verdict === "tight" ? "26–40% → A bit tight" : "> 40% → Risky";
  const roast = settings.roast ? roastLevel(result.busiestPercent, result.verdict) : null;

  const aiStatus: Status = !reply ? "running" : reply.source === "ai" ? "done" : reply.fallbackReason === "blocked" ? "done" : "fallback";
  const gateStatus: Status = !reply ? "waiting" : reply.fallbackReason === "blocked" ? "blocked" : reply.source === "ai" ? "done" : "fallback";

  const steps: { kind: Kind; name: string; status: Status; detail: string; authority: string }[] = [
    {
      kind: "code", name: "Money context", status: "done",
      detail: `Spare money ${rm(result.spare)}/month (take-home minus must-pay costs).`,
      authority: "Reads your numbers on this phone only.",
    },
    {
      kind: "code", name: "Instalment maths", status: "done",
      detail: `${rm(result.totalWithFee)} ÷ ${result.instalments} = ${rm(result.monthly)}/month.`,
      authority: "Exact arithmetic, no AI.",
    },
    {
      kind: "code", name: "Month scan", status: "done",
      detail: `Stacks this on your plans for 12 months. Peak: ${result.busiestMonth}, ${rm(result.busiestDue)}.`,
      authority: "Finds the month you'll owe the most.",
    },
    {
      kind: "code", name: "Verdict rule", status: "done",
      detail: `${rm(result.busiestDue)} ÷ ${rm(result.spare)} = ${pct}%. Rule ${rule}.`,
      authority: "Final say on the verdict. The AI cannot change it.",
    },
    {
      kind: "code", name: "Tone planner", status: "done",
      detail: `${LANG[settings.language]}${roast ? `, roast mode (${roast === "broke" ? "spicy" : "gentle"})` : ", no roast"}.`,
      authority: "Picks language and tone from your settings.",
    },
    {
      kind: "ai", name: "Future You writer", status: aiStatus,
      detail: !reply
        ? "Writing a message from the numbers…"
        : reply.source === "ai" || reply.fallbackReason === "blocked"
          ? `ILMU wrote a draft in ${(reply.ms / 1000).toFixed(1)}s. Only numbers were sent, never the item name.`
          : "AI unavailable, so Esok used its built-in template.",
      authority: "Explains the verdict in plain words. Can't decide anything.",
    },
    {
      kind: "gate", name: "Safety check", status: gateStatus,
      detail: !reply
        ? "Waiting for the draft."
        : reply.fallbackReason === "blocked"
          ? `Blocked the draft (${reply.safety?.reasons.join("; ")}). Showing the safe template instead.`
          : reply.source === "ai"
            ? "Passed: every number matches Esok's maths, no shaming words, right length."
            : "Template is pre-approved, nothing to check.",
      authority: "Only shows a message that matches the maths.",
    },
  ];

  return (
    <details className="mt-3 rounded-xl border border-stone-300/70 bg-paper/60 text-sm group" open={open}>
      <summary className="cursor-pointer select-none px-3 py-2.5 list-none flex items-center gap-2">
        <span className="eyebrow">Agent trace</span>
        <span className="font-medium text-ink">How Esok decided</span>
        <span className="ml-auto text-stone-500 group-open:rotate-180 transition-transform" aria-hidden="true">▾</span>
      </summary>
      <ol className="px-3 pb-3 space-y-2">
        {steps.map((s, i) => (
          <li key={s.name} className="flex gap-2">
            <span
              className={`mt-0.5 shrink-0 w-5 h-5 rounded-full text-[11px] font-bold flex items-center justify-center ${
                s.status === "done" ? "bg-accent-600 text-white"
                  : s.status === "blocked" ? "bg-red-600 text-white"
                    : s.status === "fallback" ? "bg-amber-400 text-ink"
                      : s.status === "running" ? "bg-violet-500 text-white animate-pulse"
                        : "bg-stone-200 text-stone-600"
              }`}
              aria-label={s.status}
            >
              {STATUS_ICON[s.status]}
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="font-mono text-[11px] text-stone-500">{i + 1}</span>
                <span className="font-semibold">{s.name}</span>
                <span className={`tag ${KIND_STYLE[s.kind]}`}>{KIND_LABEL[s.kind]}</span>
              </div>
              <p className="text-stone-700">{s.detail}</p>
              <p className="text-xs text-stone-500">{s.authority}</p>
            </div>
          </li>
        ))}
      </ol>
    </details>
  );
}
