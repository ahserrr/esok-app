import type { Settings } from "../types";
import { resetAll } from "../lib/storage";
import { rm } from "../lib/calc";

export default function SettingsView({
  settings,
  setSettings,
  onReset,
}: {
  settings: Settings;
  setSettings: (s: Settings) => void;
  onReset: () => void;
}) {
  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl p-4 shadow-sm space-y-3">
        <h2 className="font-semibold">Your money basics</h2>
        <p className="text-sm text-stone-500">
          Esok uses these two numbers to know how much you can afford each month.
        </p>
        <label className="block text-sm text-stone-500">
          Money you get each month (RM) — after tax, what actually lands in your account
          <input
            type="number" inputMode="decimal" value={settings.takeHome || ""}
            onChange={(e) => setSettings({ ...settings, takeHome: Number(e.target.value) })}
            className="w-full border rounded-xl px-3 py-3 text-lg mt-1"
          />
        </label>
        <label className="block text-sm text-stone-500">
          Money that's already spent each month (RM) — rent, bills, transport, food you can't skip
          <input
            type="number" inputMode="decimal" value={settings.fixedCosts || ""}
            onChange={(e) => setSettings({ ...settings, fixedCosts: Number(e.target.value) })}
            className="w-full border rounded-xl px-3 py-3 text-lg mt-1"
          />
        </label>
        <p className="text-sm bg-stone-50 rounded-xl p-3">
          👉 Spare money: <span className="font-semibold text-accent-700">{rm(Math.max(0, settings.takeHome - settings.fixedCosts))}</span> a month — this is what pay-later instalments eat into.
        </p>
      </div>

      <div className="bg-white rounded-2xl p-4 shadow-sm">
        <h2 className="font-semibold mb-2">Future You speaks</h2>
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              ["bm", "Bahasa Melayu"],
              ["en", "English"],
              ["manglish", "Manglish"],
            ] as const
          ).map(([v, label]) => (
            <button
              key={v}
              onClick={() => setSettings({ ...settings, language: v })}
              className={`py-3 rounded-xl text-sm font-semibold border ${
                settings.language === v ? "bg-accent-500 text-white border-accent-500" : "border-stone-300"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-2xl p-4 shadow-sm">
        <h2 className="font-semibold mb-1">Privacy</h2>
        <p className="text-sm text-stone-500">
          Your plans and money numbers stay on your phone only. When you ask Future You, just the
          numbers (amounts, months, percentages) are sent to the AI — never your name, item list, or
          anything else.
        </p>
      </div>

      <div className="bg-white rounded-2xl p-4 shadow-sm">
        <h2 className="font-semibold mb-1">Start fresh</h2>
        <p className="text-sm text-stone-500 mb-3">
          Deletes every plan, check and stat from this phone. This can't be undone.
        </p>
        <button
          onClick={() => {
            if (confirm("Delete everything? All plans, checks and stats will be gone from this phone.")) {
              resetAll();
              onReset();
            }
          }}
          className="w-full py-3.5 rounded-2xl bg-red-50 text-red-600 font-semibold active:bg-red-100"
        >
          🗑 Reset my data
        </button>
      </div>
    </div>
  );
}
