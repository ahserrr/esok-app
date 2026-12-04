import type { Decision, LogEntry } from "../types";
import { rm } from "../lib/calc";

export default function LogView({
  log,
  setLog,
  goToAsk,
}: {
  log: LogEntry[];
  setLog: (l: LogEntry[]) => void;
  goToAsk: () => void;
}) {
  const checks = log.length;
  const notBought = log.filter((e) => e.decision === "saved" || e.decision === "skipped");
  const savedRm = notBought.reduce((s, e) => s + e.result.price, 0);
  const feesAvoided = notBought.reduce((s, e) => s + Math.max(0, (e.result.totalWithFee ?? e.result.price) - e.result.price), 0);
  const bought = log.filter((e) => e.decision === "bought").length;


  const label: Record<Decision, string> = {
    bought: "🛍 Bought it",
    saved: "💰 Saved first",
    skipped: "✋ Skipped",
  };

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl p-4 shadow-sm">
        <h2 className="font-semibold mb-2">Your wins 🏆</h2>
        <div className="grid grid-cols-3 gap-2 text-center">
          <Stat value={String(checks)} label="times you checked" />
          <Stat value={String(bought)} label="bought" />
          <Stat value={rm(savedRm)} label="money you didn't borrow" />
        </div>
        {feesAvoided > 0 && (
          <p className="mt-2 text-sm text-accent-700 font-medium text-center">
            + {rm(feesAvoided)} in pay-later fees you didn't pay 🎉
          </p>
        )}
        {checks === 0 && (
          <p className="mt-2 text-sm text-stone-600">
            Nothing here yet.{" "}
            <button onClick={goToAsk} className="font-semibold text-accent-700 underline">Ask Future You</button>{" "}
            about something you want to buy, then tap what you decided — every check lands here.
          </p>
        )}
      </div>

      {log.map((e) => (
        <div key={e.id} className="bg-white rounded-2xl p-4 shadow-sm">
          <div className="flex justify-between items-start gap-3">
            <div>
              <p className="font-semibold">{e.result.item}</p>
              <p className="text-sm text-stone-600">
                {rm(e.result.price)} · {e.result.instalments} mo · uses{" "}
                {e.result.busiestPercent >= 999 ? "over 100%" : e.result.busiestPercent + "%"} of your spare money in {e.result.busiestMonth}
              </p>
            </div>
            <span className="text-xs text-stone-500 whitespace-nowrap">
              {new Date(e.createdAt).toLocaleDateString("en-MY", { day: "numeric", month: "short" })}
            </span>
          </div>
          {e.decision ? (
            <div className="mt-2 flex justify-between items-center">
              <p className="text-sm font-medium">{label[e.decision]}</p>
              <button
                onClick={() => setLog(log.filter((x) => x.id !== e.id))}
                className="text-xs text-stone-600 underline py-2 px-1"
              >
                Remove
              </button>
            </div>
          ) : (
            <div className="mt-2 grid grid-cols-3 gap-2">
              <button onClick={() => decide(e.id, "bought")} className="py-2 rounded-xl bg-accent-600 text-white text-sm font-semibold">Bought</button>
              <button onClick={() => decide(e.id, "saved")} className="py-2 rounded-xl bg-amber-400 text-stone-900 text-sm font-semibold">Saved</button>
              <button onClick={() => decide(e.id, "skipped")} className="py-2 rounded-xl bg-stone-200 text-sm font-semibold">Skipped</button>
            </div>
          )}
        </div>
      ))}
    </div>
  );

  function decide(id: string, d: Decision) {
    setLog(log.map((e) => (e.id === id ? { ...e, decision: d } : e)));
  }
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="bg-stone-50 rounded-xl py-3">
      <p className="text-xl font-bold text-accent-700">{value}</p>
      <p className="text-xs text-stone-600">{label}</p>
    </div>
  );
}
