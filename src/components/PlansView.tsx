import { useState } from "react";
import type { Plan } from "../types";
import { rm, monthlyProjection } from "../lib/calc";
import { uid } from "../lib/storage";

const APP_PRESETS = ["ShopeePayLater", "Grab PayLater", "SPayLater", "Atome", "Other"];

export default function PlansView({
  plans,
  setPlans,
}: {
  plans: Plan[];
  setPlans: (p: Plan[]) => void;
}) {
  const [editing, setEditing] = useState<Plan | "new" | null>(null);
  const projection = monthlyProjection(plans, 6);
  const totalNow = projection[0].total;
  const max = Math.max(...projection.map((p) => p.total), 1);

  function remove(id: string) {
    if (confirm("Delete this plan?")) setPlans(plans.filter((p) => p.id !== id));
  }

  return (
    <div className="space-y-4">
      <section className="bg-white rounded-2xl p-4 shadow-sm">
        <p className="text-sm text-stone-500">You owe this month (all apps)</p>
        <p className="text-4xl font-bold text-accent-700">{rm(totalNow)}</p>
        {plans.length === 0 ? (
          <p className="mt-2 text-sm text-stone-500">
            Nothing here yet — tap <span className="font-semibold text-accent-700">+ Add plan</span> below
            to list each pay-later you're still paying off.
          </p>
        ) : (
          <p className="mt-2 text-sm text-stone-500">
            Across {plans.length} plan{plans.length > 1 ? "s" : ""}. Next payment: day {plans.map((p) => p.dueDay).sort((a, b) => a - b)[0]}.
          </p>
        )}
      </section>

      <section className="bg-white rounded-2xl p-4 shadow-sm">
        <h2 className="font-semibold">What's coming</h2>
        <p className="text-sm text-stone-500 mb-3">Monthly totals for the next 6 months</p>
        <div className="flex items-end gap-2 h-36">
          {projection.map((m, i) => (
            <div key={m.label} className="flex-1 flex flex-col items-center gap-1">
              <span className="text-[10px] text-stone-500">{m.total > 0 ? rm(m.total) : ""}</span>
              <div
                className={`w-full rounded-t-md ${i === 0 ? "bg-accent-500" : "bg-accent-100"}`}
                style={{ height: `${Math.max((m.total / max) * 100, m.total > 0 ? 6 : 2)}%` }}
              />
              <span className="text-[10px] text-stone-500">{m.label}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-2">
        {plans.map((p) => (
          <div key={p.id} className="bg-white rounded-2xl p-4 shadow-sm flex justify-between items-center">
            <div>
              <p className="font-semibold">{p.app}</p>
              <p className="text-sm text-stone-500">
                {rm(p.monthly)}/mo · {p.monthsLeft} months left · due day {p.dueDay}
              </p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setEditing(p)}
                className="px-3 py-2 rounded-xl text-sm bg-stone-100 active:bg-stone-200"
              >
                Edit
              </button>
              <button
                onClick={() => remove(p.id)}
                className="px-3 py-2 rounded-xl text-sm bg-red-50 text-red-600 active:bg-red-100"
              >
                Delete
              </button>
            </div>
          </div>
        ))}
        <button
          onClick={() => setEditing("new")}
          className="w-full py-4 rounded-2xl bg-accent-500 text-white font-semibold text-lg active:bg-accent-600"
        >
          + Add plan
        </button>
      </section>

      {editing && (
        <PlanForm
          plan={editing === "new" ? null : editing}
          onSave={(p) => {
            const exists = plans.some((x) => x.id === p.id);
            setPlans(exists ? plans.map((x) => (x.id === p.id ? p : x)) : [...plans, p]);
            setEditing(null);
          }}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}

function PlanForm({
  plan,
  onSave,
  onClose,
}: {
  plan: Plan | null;
  onSave: (p: Plan) => void;
  onClose: () => void;
}) {
  const [app, setApp] = useState(plan?.app ?? "ShopeePayLater");
  const [monthly, setMonthly] = useState(String(plan?.monthly ?? ""));
  const [monthsLeft, setMonthsLeft] = useState(String(plan?.monthsLeft ?? 3));
  const [dueDay, setDueDay] = useState(String(plan?.dueDay ?? 25));

  const valid =
    app.trim().length > 0 &&
    Number(monthly) > 0 &&
    Number(monthsLeft) >= 1 &&
    Number(dueDay) >= 1 &&
    Number(dueDay) <= 28;

  return (
    <div className="fixed inset-0 bg-black/40 flex items-end" onClick={onClose}>
      <div
        className="bg-white w-full rounded-t-3xl p-5 space-y-3"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="text-lg font-bold">{plan ? "Edit plan" : "Add plan"}</h2>
        <div className="flex gap-2 flex-wrap">
          {APP_PRESETS.map((a) => (
            <button
              key={a}
              onClick={() => setApp(a)}
              className={`px-3 py-1.5 rounded-full text-sm border ${
                app === a ? "bg-accent-500 text-white border-accent-500" : "border-stone-300"
              }`}
            >
              {a}
            </button>
          ))}
        </div>
        {app === "Other" && (
          <input
            value={app === "Other" ? "" : app}
            onChange={(e) => setApp(e.target.value || "Other")}
            placeholder="App name"
            className="w-full border rounded-xl px-3 py-3 text-lg"
          />
        )}
        <label className="block text-sm text-stone-500">
          Monthly amount (RM)
          <input
            type="number" inputMode="decimal" value={monthly}
            onChange={(e) => setMonthly(e.target.value)}
            className="w-full border rounded-xl px-3 py-3 text-lg mt-1"
          />
        </label>
        <label className="block text-sm text-stone-500">
          Months left
          <input
            type="number" inputMode="numeric" value={monthsLeft}
            onChange={(e) => setMonthsLeft(e.target.value)}
            className="w-full border rounded-xl px-3 py-3 text-lg mt-1"
          />
        </label>
        <label className="block text-sm text-stone-500">
          Due day of month (1–28)
          <input
            type="number" inputMode="numeric" value={dueDay}
            onChange={(e) => setDueDay(e.target.value)}
            className="w-full border rounded-xl px-3 py-3 text-lg mt-1"
          />
        </label>
        <button
          disabled={!valid}
          onClick={() =>
            onSave({
              id: plan?.id ?? uid(),
              app: app === "Other" ? app || "Other" : app,
              monthly: Number(monthly),
              monthsLeft: Math.max(1, Math.floor(Number(monthsLeft))),
              dueDay: Math.min(28, Math.max(1, Math.floor(Number(dueDay)))),
            })
          }
          className="w-full py-4 rounded-2xl bg-accent-500 text-white font-semibold text-lg disabled:opacity-40"
        >
          Save plan
        </button>
        <button onClick={onClose} className="w-full py-3 text-stone-500">
          Cancel
        </button>
      </div>
    </div>
  );
}
