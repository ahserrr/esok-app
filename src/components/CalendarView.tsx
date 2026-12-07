import { useState } from "react";
import type { Snapshot, FlowEvent } from "../lib/money";
import { monthKey, monthLabel, parseYmd, shortDate, ymd } from "../lib/money";
import { rm } from "../lib/calc";
import CashflowChart from "./CashflowChart";

const KIND_UI: Record<FlowEvent["kind"], { label: string; dot: string }> = {
  income: { label: "Income", dot: "bg-accent-600" },
  essential: { label: "Essential", dot: "bg-sky-600" },
  subscription: { label: "Subscription", dot: "bg-violet-500" },
  loan: { label: "Loan", dot: "bg-orange-500" },
  card: { label: "Credit card", dot: "bg-orange-500" },
  bnpl: { label: "Pay later", dot: "bg-pink-600" },
  oneoff: { label: "One-off", dot: "bg-stone-500" },
};

export default function CalendarView({
  snap,
  paid,
  togglePaid,
  goToMoney,
}: {
  snap: Snapshot;
  paid: Set<string>;
  togglePaid: (key: string) => void;
  goToMoney: () => void;
}) {
  const today = new Date();
  const [offset, setOffset] = useState(0);
  const first = new Date(today.getFullYear(), today.getMonth() + offset, 1);
  const key = monthKey(first);
  const events = snap.events;
  const overdue = events.filter((e) => e.status === "overdue");
  const monthEvents = events.filter((e) => e.date.startsWith(key));
  const p = snap.payday;
  const paydays = events.filter((e) => e.kind === "income").map((e) => e.date);
  const byDay = new Map<number, FlowEvent[]>();
  monthEvents.forEach((e) => {
    const d = parseYmd(e.date).getDate();
    byDay.set(d, [...(byDay.get(d) ?? []), e]);
  });
  const dim = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const lead = (first.getDay() + 6) % 7; // Monday first
  const todayStr = ymd(today);
  const outTotal = monthEvents.filter((e) => e.dir === "out").reduce((s, e) => s + e.amount, 0);
  const summary = snap.months.find((m) => m.key === key);

  return (
    <div className="space-y-4">
      <div>
        <p className="eyebrow">Payment calendar</p>
        <h1 className="text-2xl font-extrabold">Everything you owe, in one place</h1>
        <p className="text-sm text-stone-600">SPayLater, Atome, other pay-later, loans, cards, bills and subscriptions.</p>
      </div>

      {events.length === 0 && (
        <button onClick={goToMoney} className="w-full rounded-2xl bg-amber-50 text-amber-900 p-3 text-sm text-left">
          Nothing to show yet. Add your income and monthly costs in <span className="underline font-semibold">My Money</span>, and plans in My BNPL.
        </button>
      )}

      {overdue.length > 0 && (
        <section className="rounded-2xl bg-red-50 text-red-900 p-4" role="alert">
          <p className="font-semibold">⚠️ {overdue.length} overdue payment{overdue.length > 1 ? "s" : ""}: {rm(overdue.reduce((s, e) => s + e.amount, 0))}</p>
          <ul className="mt-2 space-y-1">
            {overdue.map((e) => (
              <EventRow key={e.key} e={e} isPaid={paid.has(e.key)} togglePaid={togglePaid} />
            ))}
          </ul>
          <p className="text-xs mt-2">Late fees may apply. Already paid? Tap "Mark paid" so Esok stops counting it.</p>
        </section>
      )}

      <section className="card p-4">
        <h2 className="font-semibold">Cash flow, next 3 months</h2>
        <p className="text-xs text-stone-500 mb-2">
          Starts from your available money ({rm(snap.totals.available)}), adds income on paydays, takes off every payment and your day-to-day costs.
        </p>
        <CashflowChart points={snap.forecast.points} paydays={paydays} />
        {p.nextPayday && (
          <div className="mt-3 rounded-xl bg-stone-50 p-3 text-sm">
            <p>
              Next payday <b>{shortDate(p.nextPayday)}</b>{p.paydayEstimated ? " (guessed)" : ""}, in {p.daysToPayday} day{p.daysToPayday === 1 ? "" : "s"}: +{rm(p.paydayAmount)}
            </p>
            <p>
              Due before then: <b>{rm(p.dueTotal)}</b> in payments + about {rm(p.spreadBefore)} day-to-day
            </p>
            <p className={p.leftBeforePayday != null && p.leftBeforePayday < 0 ? "text-red-700 font-semibold" : "text-accent-700 font-semibold"}>
              Left just before payday: {p.leftBeforePayday == null ? "add a balance in My Money" : rm(p.leftBeforePayday)}
            </p>
          </div>
        )}
        {snap.forecast.firstNegative && (
          <p className="mt-2 text-sm text-red-700 font-semibold">Your balance may drop below RM0 on {shortDate(snap.forecast.firstNegative)}.</p>
        )}
      </section>

      <section className="card p-4">
        <div className="flex items-center justify-between">
          <button onClick={() => setOffset(offset - 1)} disabled={offset <= -1} className="w-10 h-10 rounded-full border disabled:opacity-30" aria-label="Previous month">‹</button>
          <h2 className="font-semibold">{monthLabel(first)}</h2>
          <button onClick={() => setOffset(offset + 1)} disabled={offset >= 3} className="w-10 h-10 rounded-full border disabled:opacity-30" aria-label="Next month">›</button>
        </div>
        <div className="grid grid-cols-7 gap-1 mt-3 text-center text-[11px] text-stone-500" aria-hidden="true">
          {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => <span key={i}>{d}</span>)}
        </div>
        <div className="grid grid-cols-7 gap-1 mt-1" aria-hidden="true">
          {Array.from({ length: lead }).map((_, i) => <span key={`l${i}`} />)}
          {Array.from({ length: dim }).map((_, i) => {
            const d = i + 1;
            const evs = byDay.get(d) ?? [];
            const isToday = ymd(new Date(first.getFullYear(), first.getMonth(), d)) === todayStr;
            const hasOverdue = evs.some((e) => e.status === "overdue");
            return (
              <div key={d} className={`h-11 rounded-lg text-xs flex flex-col items-center justify-start pt-1 ${isToday ? "ring-2 ring-ink" : ""} ${hasOverdue ? "bg-red-50" : evs.length ? "bg-stone-50" : ""}`}>
                <span className={isToday ? "font-bold" : ""}>{d}</span>
                <span className="flex gap-0.5 mt-0.5 flex-wrap justify-center">
                  {evs.slice(0, 4).map((e) => <span key={e.key} className={`w-1.5 h-1.5 rounded-full ${KIND_UI[e.kind].dot} ${e.status === "paid" ? "opacity-30" : ""}`} />)}
                </span>
              </div>
            );
          })}
        </div>
        <div className="flex flex-wrap gap-x-3 gap-y-1 mt-3 text-[11px] text-stone-600" aria-hidden="true">
          {(["income", "essential", "bnpl", "loan", "subscription", "oneoff"] as const).map((k) => (
            <span key={k}><span className={`inline-block w-2 h-2 rounded-full mr-1 ${KIND_UI[k].dot}`} />{KIND_UI[k].label}</span>
          ))}
        </div>

        {summary && (
          <p className="mt-3 text-sm text-stone-700">
            {monthLabel(first)}{summary.partial ? " (from today)" : ""}: in {rm(summary.income)} · out {rm(summary.essentials + summary.subscriptions + summary.debts + summary.bnpl + summary.oneOffs)} ·{" "}
            <b className={summary.net < 0 ? "text-red-700" : "text-accent-700"}>{summary.net < 0 ? "short " : "net "}{rm(Math.abs(summary.net))}</b>
          </p>
        )}

        <h3 className="font-semibold mt-4">Payments this month · {rm(outTotal)}</h3>
        {monthEvents.length === 0 ? (
          <p className="text-sm text-stone-500 mt-1">Nothing dated this month.</p>
        ) : (
          <ul className="mt-1 divide-y divide-stone-100">
            {monthEvents.map((e) => (
              <EventRow key={e.key} e={e} isPaid={paid.has(e.key)} togglePaid={togglePaid} />
            ))}
          </ul>
        )}
        {snap.totals.spreadMonthly > 0 && (
          <p className="text-xs text-stone-500 mt-2">Plus {rm(snap.totals.spreadMonthly)} a month of day-to-day costs (food, transport) spread across each day.</p>
        )}
      </section>
    </div>
  );
}

function EventRow({ e, isPaid, togglePaid }: { e: FlowEvent; isPaid: boolean; togglePaid: (key: string) => void }) {
  const canMark = e.dir === "out";
  const status =
    e.dir === "in" ? (e.status === "paid" ? "Received" : "Expected") : isPaid ? "Paid" : e.status === "overdue" ? "Overdue" : e.status === "paid" ? "Assumed paid" : "Upcoming";
  const statusCls = status === "Overdue" ? "text-red-700 font-semibold" : status === "Paid" || status === "Received" || status === "Assumed paid" ? "text-stone-400" : "text-stone-600";
  return (
    <li className="py-2 flex items-center gap-2 text-sm">
      <span className={`shrink-0 w-2.5 h-2.5 rounded-full ${KIND_UI[e.kind].dot}`} aria-hidden="true" />
      <span className="flex-1 min-w-0">
        <span className={`block font-medium truncate ${e.status === "paid" ? "line-through text-stone-400" : ""}`}>{e.name}</span>
        <span className="block text-xs text-stone-500">
          {shortDate(e.date)} · {KIND_UI[e.kind].label}{e.estimate ? " · date guessed" : ""} · <span className={statusCls}>{status}</span>
        </span>
      </span>
      <span className={`font-semibold whitespace-nowrap ${e.dir === "in" ? "text-accent-700" : ""}`}>{e.dir === "in" ? "+" : ""}{rm(e.amount)}</span>
      {canMark && (e.status !== "paid" || isPaid) && (
        <button onClick={() => togglePaid(e.key)} className={`shrink-0 px-2 py-1 rounded-lg text-xs border ${isPaid ? "bg-stone-100" : "border-ink"}`}>
          {isPaid ? "Undo" : "Mark paid"}
        </button>
      )}
    </li>
  );
}
