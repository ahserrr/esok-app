import { useEffect, useRef, useState } from "react";
import type { Settings } from "../types";
import type { Snapshot } from "../lib/money";
import { healthFacts, shortDate } from "../lib/money";
import { assessHealth, ruleHealth, type HealthAi, type HealthStatus } from "../lib/moneyAi";
import { loadHealthCache, saveHealthCache } from "../lib/storage";
import { rm } from "../lib/calc";
import { Stat } from "./ui";

const STATUS_UI: Record<HealthStatus, { label: string; cls: string }> = {
  healthy: { label: "Looks healthy", cls: "bg-accent-600 text-white" },
  okay: { label: "Okay, watch it", cls: "bg-amber-400 text-ink" },
  strained: { label: "Strained", cls: "bg-red-600 text-white" },
  insufficient: { label: "Need more info", cls: "bg-stone-500 text-white" },
};

type Cache = { hash: string; lang: string; at: string; result: HealthAi };

export default function OverviewView({
  snap,
  settings,
  active,
  goTo,
}: {
  snap: Snapshot;
  settings: Settings;
  active: boolean;
  goTo: (tab: "money" | "bnpl" | "buy" | "calendar") => void;
}) {
  const t = snap.totals;
  const p = snap.payday;
  const facts = healthFacts(snap);
  const hash = JSON.stringify(facts);
  const [health, setHealth] = useState<Cache | null>(() => loadHealthCache<Cache>());
  const [busy, setBusy] = useState(false);
  const reqId = useRef(0);
  const critical = snap.missing.some((m) => m.critical);
  const fresh = health && health.hash === hash && health.lang === settings.language;

  async function refresh() {
    const id = ++reqId.current;
    setBusy(true);
    const result = await assessHealth(snap, settings.language);
    if (id !== reqId.current) return;
    const c: Cache = { hash, lang: settings.language, at: new Date().toISOString(), result };
    setHealth(c);
    saveHealthCache(c);
    setBusy(false);
  }

  // Ask the AI once each time the numbers change and Overview is open.
  useEffect(() => {
    if (active && !critical && !fresh && !busy) refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, hash, settings.language]);

  const shown: HealthAi = critical ? ruleHealth(snap) : fresh ? health!.result : health?.result ?? ruleHealth(snap);
  const ui = STATUS_UI[shown.status] ?? STATUS_UI.okay;
  const upcoming = snap.events.filter((e) => e.dir === "out" && (e.status === "upcoming" || e.status === "overdue")).slice(0, 5);
  const peak = snap.months.slice(1).reduce((a, b) => (b.bnplDueFullMonth > a.bnplDueFullMonth ? b : a), snap.months[1]);

  return (
    <div className="space-y-4">
      <div>
        <p className="eyebrow">Overview</p>
        <h1 className="text-2xl font-extrabold">Your money today</h1>
      </div>

      <section className="grid grid-cols-2 gap-2">
        <Stat label="Available now" value={rm(t.available)} hint="Bank + cash + e-wallet" />
        <Stat
          label="Free before payday"
          value={p.leftBeforePayday == null ? "—" : rm(p.leftBeforePayday)}
          tone={p.leftBeforePayday != null && p.leftBeforePayday < 0 ? "red" : "accent"}
          hint={p.nextPayday ? `Payday ${shortDate(p.nextPayday)} · estimate` : "Set a payday in My Money"}
        />
        <Stat label="Pay-later this month" value={rm(t.bnplThisMonth)} hint={`${t.bnplPlans} plan${t.bnplPlans === 1 ? "" : "s"} · ${rm(t.bnplOutstanding)} left to repay`} />
        <Stat label="Savings" value={rm(t.savings)} tone="muted" hint="Kept aside, not counted as spendable" />
      </section>

      <section className="card overflow-hidden" aria-labelledby="health-title" aria-busy={busy}>
        <div className="px-4 pt-4 flex items-center gap-2">
          <h2 id="health-title" className="font-semibold flex-1">Financial health check</h2>
          <span className={`text-xs font-bold px-2 py-1 rounded-full ${ui.cls}`}>{ui.label}</span>
        </div>
        <div className="p-4 space-y-2 text-sm">
          {busy && !fresh && <p className="text-stone-500 animate-pulse">Esok's AI is reading your numbers…</p>}
          <p className="text-base font-semibold">{shown.headline}</p>
          {shown.points.length > 0 && <ul className="list-disc pl-5 space-y-1">{shown.points.map((x, i) => <li key={i}>{x}</li>)}</ul>}
          {shown.risks.length > 0 && (
            <>
              <p className="eyebrow text-red-700 pt-1">Risks</p>
              <ul className="list-disc pl-5 space-y-1">{shown.risks.map((x, i) => <li key={i}>{x}</li>)}</ul>
            </>
          )}
          {shown.tips.length > 0 && (
            <>
              <p className="eyebrow pt-1">Suggestions</p>
              <ul className="list-disc pl-5 space-y-1">{shown.tips.map((x, i) => <li key={i}>{x}</li>)}</ul>
            </>
          )}
          {critical ? (
            <button onClick={() => goTo("money")} className="mt-1 px-4 py-2 rounded-xl bg-ink text-white font-semibold">Fill in My Money →</button>
          ) : (
            <div className="flex items-center gap-3 pt-1">
              <p className="text-xs text-stone-500 flex-1">
                {shown.source === "ai" ? "AI analysis of the numbers Esok calculated." : shown.note ?? "Esok's rule-based check."} {shown.source === "ai" ? shown.note : ""} Based only on what you entered.
              </p>
              <button onClick={refresh} disabled={busy} className="text-xs font-semibold underline disabled:opacity-40">
                {busy ? "Checking…" : "Check again"}
              </button>
            </div>
          )}
        </div>
      </section>

      <button onClick={() => goTo("buy")} className="w-full py-4 rounded-2xl bg-accent-600 text-white font-semibold text-lg">
        🛒 Thinking of buying something?
      </button>

      <section className="card p-4">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">Coming up</h2>
          <button onClick={() => goTo("calendar")} className="text-sm font-semibold underline">Calendar</button>
        </div>
        {upcoming.length === 0 ? (
          <p className="text-sm text-stone-500 mt-1">No payments coming up. Add bills in My Money and plans in My BNPL.</p>
        ) : (
          <ul className="mt-1 divide-y divide-stone-100">
            {upcoming.map((e) => (
              <li key={e.key} className="py-2 flex justify-between text-sm">
                <span>
                  <span className="font-medium">{e.name}</span>{" "}
                  <span className={e.status === "overdue" ? "text-red-700 font-semibold" : "text-stone-500"}>
                    · {e.status === "overdue" ? "overdue since " : ""}{shortDate(e.date)}
                  </span>
                </span>
                <span className="font-semibold">{rm(e.amount)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {t.income > 0 && (
        <section className="card p-4">
          <h2 className="font-semibold">Next 3 months</h2>
          <p className="text-xs text-stone-500 mb-2">Income minus everything you've entered as going out.</p>
          <table className="w-full text-sm">
            <thead className="text-xs text-stone-500 text-left">
              <tr><th className="font-normal">Month</th><th className="font-normal text-right">Pay later</th><th className="font-normal text-right">Left over</th></tr>
            </thead>
            <tbody>
              {snap.months.slice(1).map((m) => (
                <tr key={m.key} className="border-t border-stone-100">
                  <td className="py-1.5">{m.label}{m === peak && m.bnplDueFullMonth > 0 ? <span className="tag border-pink-300 text-pink-700 ml-1">heaviest</span> : null}</td>
                  <td className="text-right">{rm(m.bnplDueFullMonth)}</td>
                  <td className={`text-right font-semibold ${m.net < 0 ? "text-red-700" : "text-accent-700"}`}>{rm(m.net)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
}
