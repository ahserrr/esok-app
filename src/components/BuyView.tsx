import { useRef, useState } from "react";
import type { AiVerdict, BuyAssessment, MoneyProfile, Plan, Provider, Settings } from "../types";
import type { BuyScenario, Ctx } from "../lib/money";
import { buyScenario, monthKey, parseYmd, shortDate } from "../lib/money";
import { assessBuy, type BuyAi } from "../lib/moneyAi";
import { instalmentMaths } from "../lib/providers";
import { rm } from "../lib/calc";
import { uid } from "../lib/storage";
import { pickRoast } from "../lib/roast";
import CashflowChart from "./CashflowChart";
import { Stat } from "./ui";

export const VERDICT_UI: Record<AiVerdict, { label: string; cls: string; icon: string }> = {
  affordable: { label: "Affordable", cls: "bg-accent-600 text-white", icon: "✓" },
  caution: { label: "Affordable with Caution", cls: "bg-amber-400 text-ink", icon: "!" },
  not_recommended: { label: "Not Recommended", cls: "bg-red-600 text-white", icon: "✕" },
  insufficient: { label: "Insufficient Information", cls: "bg-stone-500 text-white", icon: "?" },
};

type Method = "now" | string; // provider id or "other"

export default function BuyView({
  ctx,
  money,
  providers,
  settings,
  plans,
  setPlans,
  buyLog,
  setBuyLog,
  goToMoney,
}: {
  ctx: Ctx;
  money: MoneyProfile;
  providers: Provider[];
  settings: Settings;
  plans: Plan[];
  setPlans: (p: Plan[]) => void;
  buyLog: BuyAssessment[];
  setBuyLog: (l: BuyAssessment[]) => void;
  goToMoney: () => void;
}) {
  const [item, setItem] = useState("");
  const [price, setPrice] = useState("");
  const [method, setMethod] = useState<Method>("spaylater");
  const [months, setMonths] = useState(3);
  const [fee, setFee] = useState<string | null>(null); // null = use provider default
  const [otherFirst, setOtherFirst] = useState<"today" | "next-month">("next-month");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ sc: BuyScenario; ai: BuyAi; entry: BuyAssessment; decided: string | null } | null>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  const reqId = useRef(0);

  const priceNum = Number(price);
  const provider: Provider | undefined =
    method === "now"
      ? undefined
      : method === "other"
        ? { id: "other", name: "Other pay-later", tenures: [], firstPayment: otherFirst, lateFee: 0 }
        : providers.find((p) => p.id === method);
  const tenures = provider?.tenures ?? [];
  const defaultFee = tenures.find((t) => t.months === months)?.feePerMonthPct ?? 0;
  const feeNum = fee == null || fee === "" ? defaultFee : Number(fee);
  const maths = provider && priceNum > 0 ? instalmentMaths(priceNum, months, feeNum) : null;
  const valid = priceNum > 0 && (method === "now" || (months >= 1 && months <= 36 && feeNum >= 0 && feeNum <= 10));
  const noMoney = !money.incomes.length && !money.balances.length;

  function pickMethod(m: Method) {
    setMethod(m);
    setFee(null);
    const p = providers.find((x) => x.id === m);
    if (p && !p.tenures.some((t) => t.months === months)) setMonths(p.tenures[Math.min(1, p.tenures.length - 1)]?.months ?? 3);
  }

  async function run() {
    if (!valid || busy) return;
    const id = ++reqId.current;
    setBusy(true);
    setResult(null);
    const sc = buyScenario(ctx, { item: item.trim(), price: priceNum, method: method === "now" ? "now" : "bnpl", provider, months, feePerMonthPct: feeNum });
    const ai = await assessBuy(sc, priceNum, settings.language);
    if (id !== reqId.current) return;
    const entry: BuyAssessment = {
      id: uid(),
      createdAt: new Date().toISOString(),
      item: item.trim() || "Something",
      price: priceNum,
      method: sc.purchase.label,
      ...ai,
    };
    setBuyLog([entry, ...buyLog].slice(0, 30));
    setResult({ sc, ai, entry, decided: null });
    setBusy(false);
    requestAnimationFrame(() => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }

  function decide(d: "bought" | "wait" | "skip") {
    if (!result || result.decided) return;
    const { sc } = result;
    if (d === "bought" && sc.purchase.method === "bnpl" && provider) {
      const first = parseYmd(sc.purchase.firstDate);
      setPlans([
        ...plans,
        {
          id: uid(),
          app: provider.name === "Other pay-later" ? "Pay later" : provider.name,
          provider: provider.id,
          item: result.entry.item,
          price: priceNum,
          instalments: sc.purchase.months,
          feeTotal: sc.purchase.feeTotal,
          monthly: sc.purchase.monthly,
          monthsLeft: sc.purchase.months,
          dueDay: first.getDate(),
          anchor: monthKey(first),
          addedAt: new Date(first.getFullYear(), first.getMonth(), first.getDate()).toISOString(),
        },
      ]);
    }
    setResult({ ...result, decided: d });
  }

  return (
    <div className="space-y-4">
      <div>
        <p className="eyebrow">Should I Buy?</p>
        <h1 className="text-2xl font-extrabold">Check a buy against your whole money picture</h1>
        <p className="text-sm text-stone-600">
          Esok works out the numbers. The AI reads them and tells you if it fits, and why.
        </p>
      </div>

      {noMoney && (
        <button onClick={goToMoney} className="w-full rounded-2xl bg-amber-50 text-amber-900 p-3 text-sm text-left">
          ⚠️ You haven't added your income or balances yet, so the answer will be <b>Insufficient Information</b>.{" "}
          <span className="underline font-semibold">Add them in My Money →</span>
        </button>
      )}

      <section className="card p-4 space-y-3">
        <label className="block text-sm font-semibold">
          What is it?
          <input value={item} onChange={(e) => setItem(e.target.value)} maxLength={40} placeholder="e.g. New phone" className="mt-1 w-full border rounded-xl px-3 py-3 text-lg font-normal" />
        </label>
        <label className="block text-sm font-semibold">
          Price
          <span className="mt-1 flex items-center rounded-xl border border-stone-300 bg-white focus-within:border-ink font-normal">
            <span className="pl-3 font-mono text-stone-500">RM</span>
            <input type="number" inputMode="decimal" min={0} value={price} onChange={(e) => setPrice(e.target.value)} placeholder="0" className="w-full bg-transparent px-2 py-3 text-lg outline-none" />
          </span>
        </label>

        <div>
          <p className="text-sm font-semibold mb-1" id="method-label">How would you pay?</p>
          <div className="flex flex-wrap gap-2" role="group" aria-labelledby="method-label">
            {[{ id: "now", name: "Pay in full now" }, ...providers, { id: "other", name: "Other pay-later" }].map((p) => (
              <button
                key={p.id}
                onClick={() => pickMethod(p.id)}
                aria-pressed={method === p.id}
                className={`px-3 py-2 rounded-full text-sm border ${method === p.id ? "bg-ink text-white border-ink" : "border-stone-300"}`}
              >
                {p.name}
              </button>
            ))}
          </div>
        </div>

        {provider && (
          <div className="rounded-xl bg-stone-50 p-3 space-y-3">
            <div>
              <p className="text-sm font-semibold mb-1" id="months-label">Instalments</p>
              {tenures.length ? (
                <div className="flex gap-2 flex-wrap" role="group" aria-labelledby="months-label">
                  {tenures.map((t) => (
                    <button
                      key={t.months}
                      onClick={() => { setMonths(t.months); setFee(null); }}
                      aria-pressed={months === t.months}
                      className={`px-3 py-2 rounded-full text-sm border bg-white ${months === t.months ? "border-ink ring-2 ring-ink" : "border-stone-300"}`}
                    >
                      {t.months} month{t.months > 1 ? "s" : ""}
                    </button>
                  ))}
                </div>
              ) : (
                <input aria-labelledby="months-label" type="number" min={1} max={36} value={months} onChange={(e) => setMonths(Math.max(1, Math.floor(Number(e.target.value) || 1)))} className="w-28 border rounded-xl px-3 py-2 text-lg" />
              )}
            </div>
            <label className="block text-sm font-semibold">
              Fee per month (% of price)
              <input
                type="number" inputMode="decimal" min={0} max={10} step={0.1}
                value={fee ?? String(defaultFee)}
                onChange={(e) => setFee(e.target.value)}
                className="mt-1 w-28 border rounded-xl px-3 py-2 text-lg font-normal block"
              />
              <span className="block text-xs font-normal text-stone-500">
                {method === "other" ? "Check the fee in the app at checkout." : `Esok's default for ${provider.name}. Terms change, so check the app at checkout.`}
              </span>
            </label>
            {method === "other" && (
              <div className="flex gap-2" role="group" aria-label="First payment">
                {(["today", "next-month"] as const).map((f) => (
                  <button key={f} onClick={() => setOtherFirst(f)} aria-pressed={otherFirst === f} className={`px-3 py-2 rounded-full text-sm border bg-white ${otherFirst === f ? "border-ink ring-2 ring-ink" : "border-stone-300"}`}>
                    First payment {f === "today" ? "today" : "next month"}
                  </button>
                ))}
              </div>
            )}
            {maths && (
              <p className="text-sm" aria-live="polite">
                <b>{rm(maths.monthly)}</b> a month × {months} · fees {rm(maths.feeTotal)} · total <b>{rm(maths.total)}</b>
                <span className="block text-xs text-stone-500">
                  First payment {provider.firstPayment === "today" ? "today" : "next month"}
                </span>
              </p>
            )}
          </div>
        )}

        <button onClick={run} disabled={!valid || busy} className="w-full py-4 rounded-2xl bg-accent-600 text-white font-semibold text-lg disabled:opacity-40">
          {busy ? "Esok is thinking…" : "Should I buy it?"}
        </button>
      </section>

      {busy && (
        <div className="card p-4 animate-pulse text-sm text-stone-600" role="status">
          Working out your balance before payday and the next 3 months, then asking the AI to explain it…
        </div>
      )}

      {result && (
        <div ref={resultRef} className="scroll-mt-4">
          <ResultCard r={result} settings={settings} onDecide={decide} />
        </div>
      )}

      {buyLog.length > 0 && (
        <section className="card p-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Past checks</h2>
            <button onClick={() => confirm("Delete all past checks?") && setBuyLog([])} className="text-xs text-red-700 underline">
              Clear
            </button>
          </div>
          <ul className="mt-2 divide-y divide-stone-100">
            {buyLog.slice(0, 10).map((e) => (
              <li key={e.id} className="py-2 flex items-center gap-2 text-sm">
                <span className={`shrink-0 w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center ${VERDICT_UI[e.verdict].cls}`} aria-hidden="true">
                  {VERDICT_UI[e.verdict].icon}
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block font-medium truncate">{e.item} · {rm(e.price)}</span>
                  <span className="block text-xs text-stone-500">{VERDICT_UI[e.verdict].label} · {e.method} · {shortDate(e.createdAt.slice(0, 10))}</span>
                </span>
                <button onClick={() => setBuyLog(buyLog.filter((x) => x.id !== e.id))} className="text-xs text-stone-500 underline" aria-label={`Delete check for ${e.item}`}>
                  Delete
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function ResultCard({
  r,
  settings,
  onDecide,
}: {
  r: { sc: BuyScenario; ai: BuyAi; entry: BuyAssessment; decided: string | null };
  settings: Settings;
  onDecide: (d: "bought" | "wait" | "skip") => void;
}) {
  const { sc, ai, decided } = r;
  const v = VERDICT_UI[ai.verdict];
  const before = sc.before;
  const after = sc.after;
  const [roastSeed] = useState(() => Math.random());
  const roast = settings.roast && ai.verdict === "not_recommended" ? pickRoast(settings.language, "over", roastSeed) : null;
  const paydays = after.events.filter((e) => e.kind === "income").map((e) => e.date);

  return (
    <section className="card overflow-hidden" aria-live="polite">
      <div className={`px-4 py-3 flex items-center gap-3 ${v.cls}`}>
        <span className="w-9 h-9 rounded-full bg-white/25 font-bold text-lg flex items-center justify-center" aria-hidden="true">{v.icon}</span>
        <div>
          <p className="font-display font-extrabold text-xl leading-tight">{v.label}</p>
          <p className="text-xs opacity-90">{r.entry.item} · {rm(r.entry.price)} · {sc.purchase.label}</p>
        </div>
      </div>
      <div className="p-4 space-y-4">
        {roast && <p className="text-sm italic text-red-800">🔥 “{roast}”</p>}
        <p className="text-lg font-semibold">{ai.headline}</p>

        <div className="grid grid-cols-2 gap-2">
          <Stat
            label="Left before payday"
            value={after.payday.leftBeforePayday == null ? "—" : rm(after.payday.leftBeforePayday)}
            tone={after.payday.leftBeforePayday != null && after.payday.leftBeforePayday < 0 ? "red" : "accent"}
            hint={before.payday.leftBeforePayday == null ? "No payday set" : `Was ${rm(before.payday.leftBeforePayday)}${after.payday.nextPayday ? ` · payday ${shortDate(after.payday.nextPayday)}` : ""}`}
          />
          <Stat
            label="Lowest balance, 3 months"
            value={rm(after.forecast.lowest.balance)}
            tone={after.forecast.lowest.balance < 0 ? "red" : "ink"}
            hint={`On ${shortDate(after.forecast.lowest.date)} · was ${rm(before.forecast.lowest.balance)}`}
          />
          {sc.purchase.method === "bnpl" ? (
            <>
              <Stat label="Each month" value={rm(sc.purchase.monthly)} hint={`${sc.purchase.months} payments from ${shortDate(sc.purchase.firstDate)}`} />
              <Stat label="Total you'd pay" value={rm(sc.purchase.total)} hint={`Includes ${rm(sc.purchase.feeTotal)} fees`} />
            </>
          ) : (
            <Stat label="Paid today" value={rm(sc.purchase.total)} hint="From your available money" />
          )}
        </div>

        <div>
          <p className="text-sm font-semibold">Your balance, next 3 months <span className="font-normal text-stone-500">(Esok's forecast)</span></p>
          <CashflowChart points={before.forecast.points} after={after.forecast.points} paydays={paydays} />
        </div>

        <Block title="Why">
          <ul className="list-disc pl-5 space-y-1">{ai.why.map((w, i) => <li key={i}>{w}</li>)}</ul>
        </Block>
        {ai.remaining && <Block title="Money left">{ai.remaining}</Block>}
        {ai.payday && <Block title="Until next payday">{ai.payday}</Block>}
        {ai.months && <Block title="Next few months">{ai.months}</Block>}
        {ai.risks.length > 0 && (
          <Block title="Risks">
            <ul className="list-disc pl-5 space-y-1">{ai.risks.map((w, i) => <li key={i}>{w}</li>)}</ul>
          </Block>
        )}
        {ai.alternatives.length > 0 && (
          <Block title="Better options">
            <ul className="list-disc pl-5 space-y-1">{ai.alternatives.map((w, i) => <li key={i}>{w}</li>)}</ul>
          </Block>
        )}
        {after.missing.length > 0 && (
          <Block title="Missing information">
            <ul className="list-disc pl-5 space-y-1 text-amber-900">{after.missing.map((m) => <li key={m.field}>{m.text}</li>)}</ul>
          </Block>
        )}

        <p className="text-xs text-stone-500">
          {ai.source === "ai" ? "AI analysis of the numbers Esok calculated." : ai.note ?? "Esok's rule-based check."} {ai.source === "ai" ? ai.note : ""}{" "}
          Based only on what you entered. Esok can't guarantee a purchase is safe.
        </p>

        {decided ? (
          <p className="text-sm font-semibold text-accent-700" role="status">
            {decided === "bought"
              ? sc.purchase.method === "bnpl"
                ? "Added to My BNPL and your payment calendar."
                : "Noted. Update your balance in My Money once you've paid."
              : decided === "wait"
                ? "Good call. Check again after payday."
                : "Skipped. That's money still in your pocket."}
          </p>
        ) : (
          <div className="grid grid-cols-3 gap-2">
            <button onClick={() => onDecide("bought")} className="py-3 rounded-xl border border-stone-300 text-sm font-semibold">I'll buy it</button>
            <button onClick={() => onDecide("wait")} className="py-3 rounded-xl border border-stone-300 text-sm font-semibold">Wait till payday</button>
            <button onClick={() => onDecide("skip")} className="py-3 rounded-xl border border-stone-300 text-sm font-semibold">Skip it</button>
          </div>
        )}
      </div>
    </section>
  );
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="eyebrow text-stone-500">{title}</p>
      <div className="text-sm text-stone-800 mt-0.5">{children}</div>
    </div>
  );
}
