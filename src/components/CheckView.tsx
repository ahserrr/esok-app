import { useState } from "react";
import type { CheckResult, Plan, Settings } from "../types";
import { checkBuy } from "../lib/calc";
import FutureYou from "./FutureYou";

const INSTALMENTS = [3, 6, 12] as const;

export default function CheckView({
  plans,
  settings,
  setPlans,
  onChecked,
  onDecision,
}: {
  plans: Plan[];
  settings: Settings;
  setPlans: (p: Plan[]) => void;
  onChecked: (r: CheckResult) => void;
  onDecision: (d: "bought" | "saved" | "skipped") => void;
}) {
  const [item, setItem] = useState("");
  const [price, setPrice] = useState("");
  const [instalments, setInstalments] = useState<3 | 6 | 12>(3);
  const [fee, setFee] = useState("");
  const [result, setResult] = useState<CheckResult | null>(null);
  const [warn, setWarn] = useState<string | null>(null);

  const valid = item.trim().length > 0 && Number(price) > 0;

  function runCheck() {
    const r = checkBuy(
      {
        item: item.trim(),
        price: Number(price),
        instalments,
        feePercent: fee ? Number(fee) : undefined,
      },
      plans,
      settings,
    );
    if (settings.takeHome <= 0) {
      setWarn("Set your take-home pay in Settings first, so Future You can do the maths.");
    } else {
      setWarn(null);
    }
    setResult(r);
    onChecked(r);
  }

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl p-4 shadow-sm space-y-3">
        <h2 className="font-semibold">Should I buy this?</h2>
        <input
          value={item}
          onChange={(e) => setItem(e.target.value)}
          placeholder="What is it? e.g. AirPods"
          className="w-full border rounded-xl px-3 py-3 text-lg"
        />
        <input
          type="number" inputMode="decimal"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          placeholder="Price (RM)"
          className="w-full border rounded-xl px-3 py-3 text-lg"
        />
        <div>
          <p className="text-sm text-stone-500 mb-1">Instalments</p>
          <div className="grid grid-cols-3 gap-2">
            {INSTALMENTS.map((n) => (
              <button
                key={n}
                onClick={() => setInstalments(n)}
                className={`py-3 rounded-xl font-semibold border ${
                  instalments === n ? "bg-accent-500 text-white border-accent-500" : "border-stone-300"
                }`}
              >
                {n} mo
              </button>
            ))}
          </div>
        </div>
        <input
          type="number" inputMode="decimal"
          value={fee}
          onChange={(e) => setFee(e.target.value)}
          placeholder="Processing fee % (optional)"
          className="w-full border rounded-xl px-3 py-3 text-lg"
        />
        <button
          disabled={!valid}
          onClick={runCheck}
          className="w-full py-4 rounded-2xl bg-accent-500 text-white font-semibold text-lg disabled:opacity-40"
        >
          Check it
        </button>
        {warn && <p className="text-sm text-amber-600">{warn}</p>}
      </div>

      {result && (
        <FutureYou result={result} settings={settings} onDecision={(d) => {
          if (d === "bought") {
            setPlans([
              ...plans,
              {
                id: Math.random().toString(36).slice(2),
                app: result.item,
                monthly: result.monthly,
                monthsLeft: result.instalments,
                dueDay: new Date().getDate(),
              },
            ]);
          }
          onDecision(d);
        }} />
      )}
    </div>
  );
}
