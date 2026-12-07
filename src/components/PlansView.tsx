import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import type { Plan, Provider, Settings } from "../types";
import { pickRoast } from "../lib/roast";
import { rm, monthlyProjection } from "../lib/calc";
import { uid } from "../lib/storage";
import { addDays, monthKey, planPaymentDates, shortDate, startOfDay, ymd } from "../lib/money";
import { instalmentMaths } from "../lib/providers";

export default function PlansView({
  plans,
  setPlans,
  settings,
  goToSettings,
  openAddSignal = 0,
  providers,
  setProviders,
  paid,
}: {
  plans: Plan[];
  setPlans: (p: Plan[]) => void;
  settings: Settings;
  goToSettings: () => void;
  openAddSignal?: number;
  providers: Provider[];
  setProviders: (p: Provider[]) => void;
  paid: Set<string>;
}) {
  const [editing, setEditing] = useState<Plan | "new" | null>(null);
  const [editFees, setEditFees] = useState(false);
  const today = startOfDay(new Date());
  const planInfo = (p: Plan) => {
    const dates = planPaymentDates(p, today).filter((d) => !paid.has(`${p.id}:${ymd(d)}`) && !(p.addedAt && d < startOfDay(new Date(p.addedAt))));
    const overdue = dates.filter((d) => d < today).length;
    return { left: dates.length, next: dates.find((d) => d >= today), outstanding: dates.length * p.monthly, overdue };
  };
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
      <div>
        <p className="eyebrow">My BNPL</p>
        <h1 className="text-2xl font-extrabold">Your pay-later plans</h1>
        <p className="text-sm text-stone-600">Added by hand. Esok doesn't connect to your SPayLater or Atome account.</p>
      </div>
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
            Across {plans.length} plan{plans.length > 1 ? "s" : ""}. Still to repay in total:{" "}
            <b>{rm(plans.reduce((sum, p) => sum + planInfo(p).outstanding, 0))}</b>.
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
        {plans.map((p) => {
          const info = planInfo(p);
          const total = p.instalments ? p.monthly * p.instalments : null;
          return (
            <div key={p.id} className="card p-4">
              <div className="flex justify-between items-start gap-2">
                <div className="min-w-0">
                  <p className="font-semibold">{p.app}{p.item ? <span className="font-normal text-stone-600"> · {p.item}</span> : null}</p>
                  <p className="text-sm text-stone-600">
                    {rm(p.monthly)}/mo · {info.left} payment{info.left === 1 ? "" : "s"} left
                    {info.next ? ` · next ${shortDate(ymd(info.next))}` : ""}
                  </p>
                  <p className="text-xs text-stone-500">
                    {rm(info.outstanding)} still to repay
                    {total ? ` · total ${rm(total)}` : ""}
                    {p.price ? ` · bought for ${rm(p.price)}` : ""}
                    {p.feeTotal ? ` · fees ${rm(p.feeTotal)}` : ""}
                  </p>
                  {info.overdue > 0 && <p className="text-xs font-semibold text-red-700">⚠️ {info.overdue} payment overdue. Mark it paid in the Calendar if you've paid.</p>}
                  {info.left === 0 && <p className="text-xs font-semibold text-accent-700">✓ Fully paid</p>}
                </div>
                <div className="flex gap-2 shrink-0">
                  <button onClick={() => setEditing(p)} className="px-3 py-2 rounded-xl text-sm bg-stone-100 active:bg-stone-200">Edit</button>
                  <button onClick={() => remove(p.id)} className="px-3 py-2 rounded-xl text-sm bg-red-50 text-red-600 active:bg-red-100">Delete</button>
                </div>
              </div>
            </div>
          );
        })}
        <button
          onClick={() => setEditing("new")}
          className="w-full py-4 rounded-2xl bg-accent-600 text-white font-semibold text-lg active:bg-accent-700"
        >
          + Add plan
        </button>
      </section>

      <section className="card p-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-semibold">Provider fees</h2>
            <p className="text-xs text-stone-500">Esok's starting assumptions. Terms change, so edit them to match your app.</p>
          </div>
          <button onClick={() => setEditFees(!editFees)} className="text-sm font-semibold underline shrink-0">{editFees ? "Done" : "Edit"}</button>
        </div>
        <ul className="mt-2 space-y-2 text-sm">
          {providers.map((pr, pi) => (
            <li key={pr.id} className="rounded-xl bg-stone-50 p-3">
              <p className="font-semibold">{pr.name} <span className="font-normal text-stone-500">· first payment {pr.firstPayment === "today" ? "at checkout" : "next month"}</span></p>
              {editFees ? (
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {pr.tenures.map((t, ti) => (
                    <label key={t.months} className="text-xs text-stone-600">
                      {t.months} mo fee %/month
                      <input
                        type="number" inputMode="decimal" min={0} max={10} step={0.1} value={t.feePerMonthPct}
                        onChange={(e) => {
                          const v = Math.min(10, Math.max(0, Number(e.target.value) || 0));
                          setProviders(providers.map((x, xi) => (xi !== pi ? x : { ...x, tenures: x.tenures.map((y, yi) => (yi === ti ? { ...y, feePerMonthPct: v } : y)) })));
                        }}
                        className="mt-0.5 w-full border rounded-lg px-2 py-1.5 text-base"
                      />
                    </label>
                  ))}
                  <label className="text-xs text-stone-600">
                    Late fee (RM)
                    <input
                      type="number" inputMode="decimal" min={0} value={pr.lateFee}
                      onChange={(e) => setProviders(providers.map((x, xi) => (xi === pi ? { ...x, lateFee: Math.max(0, Number(e.target.value) || 0) } : x)))}
                      className="mt-0.5 w-full border rounded-lg px-2 py-1.5 text-base"
                    />
                  </label>
                </div>
              ) : (
                <p className="text-stone-600">
                  {pr.tenures.map((t) => `${t.months} mo: ${t.feePerMonthPct ? `${t.feePerMonthPct}%/mo` : "no fee"}`).join(" · ")} · late fee up to {rm(pr.lateFee)}
                </p>
              )}
            </li>
          ))}
        </ul>
      </section>

      {editing && (
        <PlanForm
          providers={providers}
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
  providers,
  onSave,
  onClose,
}: {
  plan: Plan | null;
  providers: Provider[];
  onSave: (p: Plan) => void;
  onClose: () => void;
}) {
  const presetFor = (p: Plan | null) => providers.find((x) => x.id === p?.provider || x.name === p?.app);
  const [app, setApp] = useState<string>(plan ? presetFor(plan)?.id ?? "other" : providers[0].id);
  const [customName, setCustomName] = useState(plan && !presetFor(plan) ? plan.app : "");
  const [item, setItem] = useState(plan?.item ?? "");
  const [price, setPrice] = useState(plan?.price ? String(plan.price) : "");
  const [length, setLength] = useState(String(plan?.instalments ?? 3));
  const [monthly, setMonthly] = useState(String(plan?.monthly ?? ""));
  const [monthsLeft, setMonthsLeft] = useState(String(plan?.monthsLeft ?? 3));
  const [dueDay, setDueDay] = useState(String(plan?.dueDay ?? 25));
  const today = startOfDay(new Date());
  const dayNum = Math.floor(Number(dueDay));
  const passed = dayNum >= 1 && dayNum < today.getDate();
  const [next, setNext] = useState<"this" | "next">(plan?.anchor && plan.anchor !== monthKey(today) ? "next" : "this");
  const sheetRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    sheetRef.current?.querySelector<HTMLElement>("input, button")?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const preset = providers.find((p) => p.id === app);
  const name = app === "other" ? customName.trim() : preset?.name ?? "";
  const lengthNum = Math.floor(Number(length));
  const feePct = preset?.tenures.find((t) => t.months === lengthNum)?.feePerMonthPct ?? 0;
  const maths = Number(price) > 0 && lengthNum >= 1 ? instalmentMaths(Number(price), lengthNum, feePct) : null;

  const errors = {
    name: app === "other" && !name ? "Type the app's name." : null,
    monthly: monthly !== "" && !(Number(monthly) > 0) ? "Amount must be more than RM0." : null,
    monthsLeft: !(Number(monthsLeft) >= 1) ? "At least 1 payment." : null,
    dueDay: !(dayNum >= 1 && dayNum <= 31) ? "Pick a day from 1 to 31." : null,
  };
  const valid = !!name && Number(monthly) > 0 && !errors.monthsLeft && !errors.dueDay;
  const nextMonthDate = new Date(today.getFullYear(), today.getMonth() + 1, 1);

  function save() {
    const anchorDate = next === "this" ? today : nextMonthDate;
    // If this month's payment date already passed and isn't paid, count it as overdue (added before that date).
    const addedAt = next === "this" && passed ? new Date(today.getFullYear(), today.getMonth(), 1).toISOString() : plan?.addedAt && plan.anchor === monthKey(anchorDate) ? plan.addedAt : today.toISOString();
    onSave({
      id: plan?.id ?? uid(),
      app: name,
      provider: preset?.id,
      item: item.trim() || undefined,
      price: Number(price) > 0 ? Number(price) : undefined,
      instalments: lengthNum >= 1 ? lengthNum : undefined,
      feeTotal: maths && Math.abs(maths.monthly - Number(monthly)) < 0.01 ? maths.feeTotal : plan?.feeTotal,
      monthly: Number(monthly),
      monthsLeft: Math.max(1, Math.floor(Number(monthsLeft))),
      dueDay: Math.min(31, Math.max(1, dayNum)),
      anchor: monthKey(anchorDate),
      addedAt,
    });
  }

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
          {[...providers.map((p) => ({ id: p.id, name: p.name })), { id: "other", name: "Other" }].map((a) => (
            <button
              key={a.id}
              onClick={() => setApp(a.id)}
              aria-pressed={app === a.id}
              className={`px-3 py-2 rounded-full text-sm border ${app === a.id ? "bg-accent-600 text-white border-accent-600" : "border-stone-300"}`}
            >
              {a.name}
            </button>
          ))}
        </div>
        {app === "other" && (
          <FormField label="App name" error={errors.name}>
            <input value={customName} onChange={(e) => setCustomName(e.target.value)} placeholder="e.g. Grab PayLater, Boost PayFlex" maxLength={30} className="w-full border rounded-xl px-3 py-3 text-lg" />
          </FormField>
        )}
        <FormField label="What did you buy? (optional)">
          <input value={item} onChange={(e) => setItem(e.target.value)} maxLength={40} placeholder="e.g. Phone" className="w-full border rounded-xl px-3 py-3 text-lg" />
        </FormField>
        <div className="grid grid-cols-2 gap-2">
          <FormField label="Price (optional)">
            <input type="number" inputMode="decimal" min={0} value={price} onChange={(e) => setPrice(e.target.value)} className="w-full border rounded-xl px-3 py-3 text-lg" />
          </FormField>
          <FormField label="Plan length (months)">
            <input type="number" inputMode="numeric" min={1} value={length} onChange={(e) => setLength(e.target.value)} className="w-full border rounded-xl px-3 py-3 text-lg" />
          </FormField>
        </div>
        {maths && (
          <p className="text-sm rounded-xl bg-stone-50 p-3">
            {preset ? `${preset.name} ${feePct ? `fee ${feePct}%/month` : "no fee"} for ${lengthNum} months` : "No fee assumed"}: <b>{rm(maths.monthly)}</b>/month, total {rm(maths.total)} ({rm(maths.feeTotal)} fees).{" "}
            <button type="button" onClick={() => setMonthly(String(maths.monthly))} className="font-semibold underline">Use {rm(maths.monthly)}</button>
          </p>
        )}
        <FormField label="Monthly amount (RM)" error={errors.monthly}>
          <input type="number" inputMode="decimal" min={0} value={monthly} onChange={(e) => setMonthly(e.target.value)} className="w-full border rounded-xl px-3 py-3 text-lg" />
        </FormField>
        <div className="grid grid-cols-2 gap-2">
          <FormField label="Payments left" error={errors.monthsLeft}>
            <input type="number" inputMode="numeric" min={1} value={monthsLeft} onChange={(e) => setMonthsLeft(e.target.value)} className="w-full border rounded-xl px-3 py-3 text-lg" />
          </FormField>
          <FormField label="Due day (1–31)" error={errors.dueDay}>
            <input type="number" inputMode="numeric" min={1} max={31} value={dueDay} onChange={(e) => setDueDay(e.target.value)} className="w-full border rounded-xl px-3 py-3 text-lg" />
          </FormField>
        </div>
        <div>
          <p className="text-sm text-stone-600 mb-1" id="next-pay">Next payment</p>
          <div className="flex gap-2 flex-wrap" role="group" aria-labelledby="next-pay">
            {(["this", "next"] as const).map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setNext(n)}
                aria-pressed={next === n}
                className={`px-3 py-2 rounded-full text-sm border ${next === n ? "bg-ink text-white border-ink" : "border-stone-300"}`}
              >
                {n === "this" ? (passed ? "This month (not paid yet, overdue)" : "This month") : "Next month"}
              </button>
            ))}
          </div>
          {dayNum >= 1 && dayNum <= 31 && (
            <p className="text-xs text-stone-500 mt-1">
              First counted payment: {shortDate(ymd(next === "this" ? new Date(today.getFullYear(), today.getMonth(), Math.min(dayNum, 28)) : addDays(nextMonthDate, Math.min(dayNum, 28) - 1)))}
            </p>
          )}
        </div>
        <button disabled={!valid} onClick={save} className="w-full py-4 rounded-2xl bg-accent-600 text-white font-semibold text-lg disabled:opacity-40">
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
