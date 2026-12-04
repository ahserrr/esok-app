import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import type { Plan, Settings } from "../types";
import { pickRoast } from "../lib/roast";
import { rm, monthlyProjection } from "../lib/calc";
import { uid } from "../lib/storage";

// SPayLater is Shopee's pay-later, so it is listed once.
const APP_PRESETS = ["SPayLater", "Grab PayLater", "Atome", "Other"];

export default function PlansView({
  plans,
  setPlans,
  settings,
  goToSettings,
  openAddSignal = 0,
}: {
  plans: Plan[];
  setPlans: (p: Plan[]) => void;
  settings: Settings;
  goToSettings: () => void;
  openAddSignal?: number;
}) {
  const [editing, setEditing] = useState<Plan | "new" | null>(null);
  // Coming from the start screen's "Add my Pay Later plans" opens the form straight away.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (openAddSignal > 0) setEditing("new");
  }, [openAddSignal]);
  const [roastSeed] = useState(() => Math.random());
  const projection = monthlyProjection(plans, 6);
  const totalNow = projection[0].total;
  const spare = Math.max(0, settings.takeHome - settings.fixedCosts);
  const overBudget = settings.takeHome > 0 && totalNow > 0 && totalNow > spare * 0.4;
  const broke = settings.takeHome > 0 && totalNow > spare;
  const max = Math.max(...projection.map((p) => p.total), 1);

  const closeForm = useCallback(() => setEditing(null), []);

  function remove(id: string) {
    if (confirm("Delete this plan?")) setPlans(plans.filter((p) => p.id !== id));
  }

  return (
    <div className="space-y-4">
      <button onClick={goToSettings} className="w-full card px-4 py-3 flex items-center gap-3 text-left">
        <span className="text-xl" aria-hidden="true">💰</span>
        {settings.takeHome > 0 ? (
          <span className="flex-1 text-sm">
            <span className="block text-stone-600">Your money each month</span>
            <span className="font-semibold">
              {rm(settings.takeHome)} in · {rm(settings.fixedCosts)} must-pay · <span className="text-accent-700">{rm(spare)} spare</span>
            </span>
          </span>
        ) : (
          <span className="flex-1 text-sm font-semibold text-red-700">Add your take-home money first, so Future You can judge your plans.</span>
        )}
        <span className="text-sm font-semibold underline">Edit</span>
      </button>

      <section className="card p-4">
        <p className="text-sm text-stone-600">You owe this month (all apps)</p>
        <p className="text-4xl font-bold text-accent-700">{rm(totalNow)}</p>
        {plans.length === 0 ? (
          <p className="mt-2 text-sm text-stone-600">
            Nothing here yet — tap <span className="font-semibold text-accent-700">+ Add plan</span> below
            to list each pay-later you're still paying off.
          </p>
        ) : (
          <p className="mt-2 text-sm text-stone-600">
            Across {plans.length} plan{plans.length > 1 ? "s" : ""}. Next payment: day {plans.map((p) => p.dueDay).sort((a, b) => a - b)[0]}.
          </p>
        )}
      </section>

      {overBudget && (
        <section className={`rounded-2xl p-4 flex gap-3 ${broke ? "bg-red-50 text-red-800" : "bg-orange-50 text-orange-900"}`} role="status">
          <span className="text-2xl" aria-hidden="true">{settings.roast ? "🔥" : "⚠️"}</span>
          <div>
            <p className="text-sm font-semibold">
              {broke
                ? `This month's pay-later (${rm(totalNow)}) is more than your spare money (${rm(spare)}).`
                : `Pay-later already eats ${Math.round((totalNow / Math.max(spare, 1)) * 100)}% of your spare money this month.`}
            </p>
            {settings.roast && (
              <p className="text-sm mt-1 italic">“{pickRoast(settings.language, broke ? "broke" : "over", roastSeed)}”</p>
            )}
          </div>
        </section>
      )}

      <section className="card p-4">
        <h2 className="font-semibold">What's coming</h2>
        <p className="text-sm text-stone-600 mb-3">Monthly totals for the next 6 months</p>
        {plans.length === 0 ? (
          <div className="h-36 rounded-xl border-2 border-dashed border-stone-200 flex items-center justify-center text-sm text-stone-600 text-center px-6">
            Add a plan and you'll see what you owe each month here.
          </div>
        ) : (
          <div className="flex gap-2 h-40" role="img" aria-label={projection.map((m) => `${m.longLabel}: ${rm(m.total)}`).join(", ")}>
            {projection.map((m, i) => (
              <div key={m.label} className="flex-1 h-full flex flex-col items-center gap-1">
                {/* bar area has a real height, so % bar heights work */}
                <div className="flex-1 w-full flex flex-col justify-end items-center gap-1">
                  <span className="text-[10px] text-stone-600 whitespace-nowrap">{m.total > 0 ? rm(m.total) : ""}</span>
                  <div
                    className={`w-full rounded-t-md transition-all ${i === 0 ? "bg-accent-600" : "bg-accent-100"}`}
                    style={{ height: `${Math.max((m.total / max) * 75, m.total > 0 ? 6 : 2)}%` }}
                  />
                </div>
                <span className="text-[10px] text-stone-600">{m.label}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-2">
        {plans.map((p) => (
          <div key={p.id} className="card p-4 flex justify-between items-center">
            <div>
              <p className="font-semibold">{p.app}</p>
              <p className="text-sm text-stone-600">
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
          className="w-full py-4 rounded-2xl bg-accent-600 text-white font-semibold text-lg active:bg-accent-700"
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
          onClose={closeForm}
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
  const isPreset = (a: string) => APP_PRESETS.includes(a) && a !== "Other";
  const initialApp = plan ? (isPreset(plan.app) ? plan.app : "Other") : "SPayLater";
  const [app, setApp] = useState(initialApp);
  const [customName, setCustomName] = useState(plan && !isPreset(plan.app) ? plan.app : "");
  const [monthly, setMonthly] = useState(String(plan?.monthly ?? ""));
  const [monthsLeft, setMonthsLeft] = useState(String(plan?.monthsLeft ?? 3));
  const [dueDay, setDueDay] = useState(String(plan?.dueDay ?? 25));
  const sheetRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    sheetRef.current?.querySelector<HTMLElement>("input, button")?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const name = app === "Other" ? customName.trim() : app;
  const errors = {
    name: app === "Other" && !name ? "Type the app's name." : null,
    monthly: monthly !== "" && !(Number(monthly) > 0) ? "Amount must be more than RM0." : null,
    monthsLeft: !(Number(monthsLeft) >= 1) ? "At least 1 month." : null,
    dueDay: !(Number(dueDay) >= 1 && Number(dueDay) <= 28) ? "Pick a day from 1 to 28." : null,
  };
  const valid = !!name && Number(monthly) > 0 && !errors.monthsLeft && !errors.dueDay;

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-end justify-center" onClick={onClose}>
      <div
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="plan-form-title"
        className="bg-white w-full max-w-md rounded-t-3xl p-5 space-y-3 max-h-[90vh] overflow-y-auto"
        style={{ paddingBottom: "calc(1.25rem + env(safe-area-inset-bottom))" }}
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="plan-form-title" className="text-lg font-bold">{plan ? "Edit plan" : "Add plan"}</h2>
        <div className="flex gap-2 flex-wrap" role="group" aria-label="Pay-later app">
          {APP_PRESETS.map((a) => (
            <button
              key={a}
              onClick={() => setApp(a)}
              aria-pressed={app === a}
              className={`px-3 py-2 rounded-full text-sm border ${
                app === a ? "bg-accent-600 text-white border-accent-600" : "border-stone-300"
              }`}
            >
              {a}
            </button>
          ))}
        </div>
        {app === "Other" && (
          <FormField label="App name" error={errors.name}>
            <input
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              placeholder="e.g. Boost PayFlex"
              maxLength={30}
              className="w-full border rounded-xl px-3 py-3 text-lg"
            />
          </FormField>
        )}
        <FormField label="Monthly amount (RM)" error={errors.monthly}>
          <input
            type="number" inputMode="decimal" min={0} value={monthly}
            onChange={(e) => setMonthly(e.target.value)}
            className="w-full border rounded-xl px-3 py-3 text-lg"
          />
        </FormField>
        <FormField label="Months left" error={errors.monthsLeft}>
          <input
            type="number" inputMode="numeric" min={1} value={monthsLeft}
            onChange={(e) => setMonthsLeft(e.target.value)}
            className="w-full border rounded-xl px-3 py-3 text-lg"
          />
        </FormField>
        <FormField label="Due day of month (1–28)" error={errors.dueDay}>
          <input
            type="number" inputMode="numeric" min={1} max={28} value={dueDay}
            onChange={(e) => setDueDay(e.target.value)}
            className="w-full border rounded-xl px-3 py-3 text-lg"
          />
        </FormField>
        <button
          disabled={!valid}
          onClick={() =>
            onSave({
              id: plan?.id ?? uid(),
              app: name,
              monthly: Number(monthly),
              monthsLeft: Math.max(1, Math.floor(Number(monthsLeft))),
              dueDay: Math.min(28, Math.max(1, Math.floor(Number(dueDay)))),
            })
          }
          className="w-full py-4 rounded-2xl bg-accent-600 text-white font-semibold text-lg disabled:opacity-40"
        >
          Save plan
        </button>
        <button onClick={onClose} className="w-full py-3 text-stone-600 font-medium">
          Cancel
        </button>
      </div>
    </div>
  );
}

function FormField({ label, error, children }: { label: string; error?: string | null; children: ReactNode }) {
  return (
    <label className="block text-sm text-stone-600">
      {label}
      <div className="mt-1">{children}</div>
      {error && <span className="block mt-1 text-sm text-red-700">{error}</span>}
    </label>
  );
}
