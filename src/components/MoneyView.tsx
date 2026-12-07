import { useCallback, useState } from "react";
import type { Balance, BalanceKind, Bill, BillKind, Income, MoneyProfile, OneOff } from "../types";
import type { Snapshot } from "../lib/money";
import { daysBetween, shortDate, ymd } from "../lib/money";
import { rm } from "../lib/calc";
import { uid } from "../lib/storage";
import { sampleMoney } from "../lib/sample";
import { EstimateTag, ItemForm, Stat, type FieldDef } from "./ui";

const BALANCE_KIND: Record<BalanceKind, string> = { bank: "Bank", cash: "Cash", ewallet: "E-wallet", savings: "Savings" };
const BILL_KIND: Record<BillKind, string> = { essential: "Essential", subscription: "Subscription", loan: "Loan", card: "Credit card" };

type Editing =
  | { list: "incomes"; item: Income | null }
  | { list: "balances"; item: Balance | null }
  | { list: "bills"; item: Bill | null }
  | { list: "oneOffs"; item: OneOff | null }
  | { list: "goal" };

export default function MoneyView({
  money,
  setMoney,
  snap,
  onLoadSample,
}: {
  money: MoneyProfile;
  setMoney: (m: MoneyProfile) => void;
  snap: Snapshot;
  onLoadSample: (m: MoneyProfile) => void;
}) {
  const [editing, setEditing] = useState<Editing | null>(null);
  const close = useCallback(() => setEditing(null), []);
  const t = snap.totals;
  const p = snap.payday;
  const now = new Date().toISOString();
  const empty = !money.incomes.length && !money.balances.length && !money.bills.length;

  function upsert<K extends "incomes" | "balances" | "bills" | "oneOffs">(list: K, item: MoneyProfile[K][number]) {
    const arr = money[list] as { id: string }[];
    const exists = arr.some((x) => x.id === item.id);
    const next = { ...money, [list]: exists ? arr.map((x) => (x.id === item.id ? item : x)) : [...arr, item] };
    if (list === "balances") next.balancesUpdatedAt = now;
    setMoney(next);
    setEditing(null);
  }
  function remove(list: "incomes" | "balances" | "bills" | "oneOffs", id: string) {
    setMoney({ ...money, [list]: (money[list] as { id: string }[]).filter((x) => x.id !== id) });
    setEditing(null);
  }

  const balanceAge = money.balancesUpdatedAt ? daysBetween(new Date(money.balancesUpdatedAt), new Date()) : null;

  return (
    <div className="space-y-4">
      <div>
        <p className="eyebrow">My Money</p>
        <h1 className="text-2xl font-extrabold">What you have, what's spoken for</h1>
        <p className="text-sm text-stone-600">Rough numbers are fine. Everything stays on this phone, and you can edit or delete any of it.</p>
      </div>

      {empty && (
        <div className="card p-4 border-dashed">
          <p className="text-sm text-stone-700">Just looking around? Load a sample student's money to see how Esok works. You can clear it any time.</p>
          <button onClick={() => onLoadSample(sampleMoney())} className="mt-2 px-4 py-2 rounded-xl border border-ink font-semibold text-sm">
            Load sample data
          </button>
        </div>
      )}

      <section className="card p-4" aria-labelledby="split-title">
        <h2 id="split-title" className="font-semibold">Your money, split up</h2>
        <p className="text-xs text-stone-500 mb-3">Savings are never counted as money to spend.</p>
        <div className="grid grid-cols-2 gap-2">
          <Stat label="Available now" value={rm(t.available)} hint="Bank + cash + e-wallet" />
          <Stat label="Savings (kept aside)" value={rm(t.savings)} tone="muted" hint="Not counted as spendable" />
          <Stat
            label="Reserved before payday"
            value={rm(p.dueTotal + p.spreadBefore)}
            hint={p.nextPayday ? `Bills, repayments and day-to-day costs until ${shortDate(p.nextPayday)}` : "Add a payday to work this out"}
          />
          <Stat
            label="Expected income"
            value={p.nextPayday ? rm(p.paydayAmount) : "—"}
            hint={p.nextPayday ? `On ${shortDate(p.nextPayday)}${p.paydayEstimated ? " (date guessed)" : ""}` : "No income entered"}
          />
        </div>
        <div className={`mt-2 rounded-xl p-3 ${p.leftBeforePayday != null && p.leftBeforePayday < 0 ? "bg-red-50" : "bg-accent-50"}`}>
          <p className="text-xs text-stone-700">
            Free to spend before payday <EstimateTag />
          </p>
          <p className={`text-2xl font-extrabold ${p.leftBeforePayday != null && p.leftBeforePayday < 0 ? "text-red-700" : "text-accent-700"}`}>
            {p.leftBeforePayday == null ? "—" : rm(p.leftBeforePayday)}
          </p>
          <p className="text-[11px] text-stone-600">Available now minus everything reserved above.</p>
        </div>
        {snap.missing.length > 0 && (
          <ul className="mt-3 text-sm text-amber-900 bg-amber-50 rounded-xl p-3 list-disc pl-6">
            {snap.missing.map((m) => (
              <li key={m.field}>{m.text}</li>
            ))}
          </ul>
        )}
      </section>

      <ListCard
        title="Income each month"
        hint="Salary, allowance, PTPTN, part-time, freelance. The day it lands is your payday."
        items={money.incomes.map((i) => ({
          id: i.id,
          main: i.name,
          sub: i.day ? `Lands on day ${i.day}` : "No payday set",
          amount: rm(i.amount),
          onEdit: () => setEditing({ list: "incomes", item: i }),
        }))}
        addLabel="+ Add income"
        onAdd={() => setEditing({ list: "incomes", item: null })}
      />

      <ListCard
        title="Balances right now"
        hint={
          balanceAge == null
            ? "Bank accounts, cash, e-wallets (TNG, GrabPay, Boost) and savings."
            : `Last updated ${balanceAge === 0 ? "today" : `${balanceAge} day${balanceAge > 1 ? "s" : ""} ago`}. Update them now and then.`
        }
        items={money.balances.map((b) => ({
          id: b.id,
          main: b.name,
          sub: BALANCE_KIND[b.kind] + (b.kind === "savings" ? " · not spendable" : ""),
          amount: rm(b.amount),
          onEdit: () => setEditing({ list: "balances", item: b }),
        }))}
        addLabel="+ Add balance"
        onAdd={() => setEditing({ list: "balances", item: null })}
        extra={
          money.balances.length > 0 && balanceAge !== 0 ? (
            <button onClick={() => setMoney({ ...money, balancesUpdatedAt: now })} className="text-sm font-semibold underline">
              These are still right
            </button>
          ) : null
        }
      />

      <ListCard
        title="Monthly costs"
        hint="Essentials (rent, food, transport, phone), subscriptions, loans and credit cards. Pay-later plans go in My BNPL, so they're not counted twice."
        items={money.bills.map((b) => ({
          id: b.id,
          main: b.name,
          sub: `${BILL_KIND[b.kind]} · ${b.day ? `due day ${b.day}` : "spread across the month"}${b.owed ? ` · ${rm(b.owed)} still owed` : ""}`,
          amount: rm(b.amount) + "/mo",
          onEdit: () => setEditing({ list: "bills", item: b }),
        }))}
        addLabel="+ Add monthly cost"
        onAdd={() => setEditing({ list: "bills", item: null })}
      />

      <ListCard
        title="One-off money coming up"
        hint="Things like a car service, wedding gift, semester fees, or a bonus or refund coming in."
        items={money.oneOffs.map((o) => ({
          id: o.id,
          main: o.name,
          sub: `${o.dir === "in" ? "Coming in" : "Going out"} on ${shortDate(o.date)}`,
          amount: (o.dir === "in" ? "+" : "−") + rm(o.amount),
          onEdit: () => setEditing({ list: "oneOffs", item: o }),
        }))}
        addLabel="+ Add one-off"
        onAdd={() => setEditing({ list: "oneOffs", item: null })}
      />

      <button onClick={() => setEditing({ list: "goal" })} className="w-full card p-4 flex items-center gap-3 text-left">
        <span className="text-xl" aria-hidden="true">🎯</span>
        <span className="flex-1">
          <span className="block font-semibold">Savings goal</span>
          <span className="block text-sm text-stone-600">
            {money.savingsGoal > 0 ? `${rm(money.savingsGoal)} a month` : "Not set. Esok uses this when judging a buy."}
          </span>
        </span>
        <span className="text-sm font-semibold underline">Edit</span>
      </button>

      {!empty && (
        <button
          onClick={() => {
            if (confirm("Clear everything in My Money? Your pay-later plans are kept.")) {
              setMoney({ incomes: [], balances: [], bills: [], oneOffs: [], savingsGoal: 0, balancesUpdatedAt: null });
            }
          }}
          className="w-full py-3 text-sm text-red-700 font-medium"
        >
          Clear My Money
        </button>
      )}

      {editing && <Editor editing={editing} money={money} upsert={upsert} remove={remove} setMoney={setMoney} close={close} />}
    </div>
  );
}

function Editor({
  editing,
  money,
  upsert,
  remove,
  setMoney,
  close,
}: {
  editing: Editing;
  money: MoneyProfile;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  upsert: (list: any, item: any) => void;
  remove: (list: "incomes" | "balances" | "bills" | "oneOffs", id: string) => void;
  setMoney: (m: MoneyProfile) => void;
  close: () => void;
}) {
  const now = new Date().toISOString();
  const day = (x: unknown) => (x == null || x === "" ? null : Math.min(31, Math.max(1, Math.floor(Number(x)))));

  if (editing.list === "goal") {
    return (
      <ItemForm
        title="Savings goal"
        fields={[{ key: "goal", label: "Put aside each month", type: "money", required: false, hint: "Leave empty for no goal" }]}
        initial={{ goal: money.savingsGoal || "" }}
        onSave={(v) => {
          setMoney({ ...money, savingsGoal: Math.max(0, Number(v.goal) || 0) });
          close();
        }}
        onClose={close}
      />
    );
  }

  if (editing.list === "incomes") {
    const i = editing.item;
    const fields: FieldDef[] = [
      { key: "name", label: "Name", type: "text", placeholder: "e.g. Salary, PTPTN, Grab driving", required: true },
      { key: "amount", label: "Amount each month", type: "money", hint: "After tax, what actually lands" },
      { key: "day", label: "Day it lands (payday)", type: "day", noneLabel: "Not sure" },
    ];
    return (
      <ItemForm
        title={i ? "Edit income" : "Add income"}
        fields={fields}
        initial={{ name: i?.name ?? "", amount: i?.amount ?? "", day: i?.day ?? null }}
        onSave={(v) => upsert("incomes", { id: i?.id ?? uid(), name: String(v.name).trim(), amount: Number(v.amount), day: day(v.day) })}
        onDelete={i ? () => remove("incomes", i.id) : undefined}
        onClose={close}
      />
    );
  }

  if (editing.list === "balances") {
    const b = editing.item;
    return (
      <ItemForm
        title={b ? "Edit balance" : "Add balance"}
        fields={[
          { key: "kind", label: "Type", type: "choice", options: Object.entries(BALANCE_KIND).map(([value, label]) => ({ value, label })) },
          { key: "name", label: "Name", type: "text", placeholder: "e.g. Maybank, Touch 'n Go, ASB", required: true },
          { key: "amount", label: "Balance now", type: "money", required: false },
        ]}
        initial={{ kind: b?.kind ?? "bank", name: b?.name ?? "", amount: b?.amount ?? "" }}
        onSave={(v) => upsert("balances", { id: b?.id ?? uid(), kind: v.kind as BalanceKind, name: String(v.name).trim(), amount: Math.max(0, Number(v.amount) || 0) })}
        onDelete={b ? () => remove("balances", b.id) : undefined}
        onClose={close}
      />
    );
  }

  if (editing.list === "bills") {
    const b = editing.item;
    return (
      <ItemForm
        title={b ? "Edit monthly cost" : "Add monthly cost"}
        fields={[
          { key: "kind", label: "Type", type: "choice", options: Object.entries(BILL_KIND).map(([value, label]) => ({ value, label })) },
          { key: "name", label: "Name", type: "text", placeholder: "e.g. Rent, Food, Petrol, Netflix, PTPTN", required: true },
          { key: "amount", label: "Amount each month", type: "money" },
          { key: "day", label: "Due day", type: "day", noneLabel: "Spread over month", hint: "Food and transport have no single day: pick 'Spread over month'." },
          { key: "owed", label: "Still owed in total", type: "money", required: false, hint: "Optional" },
        ]}
        showIf={(k, v) => k !== "owed" || v.kind === "loan" || v.kind === "card"}
        initial={{ kind: b?.kind ?? "essential", name: b?.name ?? "", amount: b?.amount ?? "", day: b?.day ?? null, owed: b?.owed ?? "" }}
        onSave={(v) =>
          upsert("bills", {
            id: b?.id ?? uid(),
            kind: v.kind as BillKind,
            name: String(v.name).trim(),
            amount: Number(v.amount),
            day: day(v.day),
            owed: v.kind === "loan" || v.kind === "card" ? Math.max(0, Number(v.owed) || 0) || undefined : undefined,
            addedAt: b?.addedAt ?? now,
          })
        }
        onDelete={b ? () => remove("bills", b.id) : undefined}
        onClose={close}
      />
    );
  }

  const o = editing.item;
  return (
    <ItemForm
      title={o ? "Edit one-off" : "Add one-off"}
      fields={[
        { key: "dir", label: "Money is", type: "choice", options: [{ value: "out", label: "Going out" }, { value: "in", label: "Coming in" }] },
        { key: "name", label: "What is it?", type: "text", placeholder: "e.g. Car service, Raya balik kampung", required: true },
        { key: "amount", label: "Amount", type: "money" },
        { key: "date", label: "When", type: "date" },
      ]}
      initial={{ dir: o?.dir ?? "out", name: o?.name ?? "", amount: o?.amount ?? "", date: o?.date ?? ymd(new Date()) }}
      onSave={(v) =>
        upsert("oneOffs", { id: o?.id ?? uid(), dir: v.dir as "in" | "out", name: String(v.name).trim(), amount: Number(v.amount), date: String(v.date), addedAt: o?.addedAt ?? now })
      }
      onDelete={o ? () => remove("oneOffs", o.id) : undefined}
      onClose={close}
    />
  );
}

function ListCard({
  title,
  hint,
  items,
  addLabel,
  onAdd,
  extra,
}: {
  title: string;
  hint: string;
  items: { id: string; main: string; sub: string; amount: string; onEdit: () => void }[];
  addLabel: string;
  onAdd: () => void;
  extra?: React.ReactNode;
}) {
  return (
    <section className="card p-4">
      <h2 className="font-semibold">{title}</h2>
      <p className="text-xs text-stone-500">{hint}</p>
      {items.length > 0 && (
        <ul className="mt-2 divide-y divide-stone-100">
          {items.map((it) => (
            <li key={it.id}>
              <button onClick={it.onEdit} className="w-full py-2.5 flex items-center gap-2 text-left">
                <span className="flex-1 min-w-0">
                  <span className="block font-medium truncate">{it.main}</span>
                  <span className="block text-xs text-stone-500">{it.sub}</span>
                </span>
                <span className="font-semibold whitespace-nowrap">{it.amount}</span>
                <span className="text-stone-400" aria-hidden="true">›</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-2 flex items-center justify-between gap-2">
        <button onClick={onAdd} className="px-3 py-2 rounded-xl bg-stone-100 font-semibold text-sm active:bg-stone-200">
          {addLabel}
        </button>
        {extra}
      </div>
    </section>
  );
}
