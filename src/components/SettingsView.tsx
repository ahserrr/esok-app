import type { Settings } from "../types";
import { resetAll } from "../lib/storage";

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
        <h2 className="font-semibold">Money settings</h2>
        <label className="block text-sm text-stone-500">
          Monthly take-home pay (RM)
          <input
            type="number" inputMode="decimal" value={settings.takeHome || ""}
            onChange={(e) => setSettings({ ...settings, takeHome: Number(e.target.value) })}
            className="w-full border rounded-xl px-3 py-3 text-lg mt-1"
          />
        </label>
        <label className="block text-sm text-stone-500">
          Fixed costs per month (RM) — rent, bills, transport
          <input
            type="number" inputMode="decimal" value={settings.fixedCosts || ""}
            onChange={(e) => setSettings({ ...settings, fixedCosts: Number(e.target.value) })}
            className="w-full border rounded-xl px-3 py-3 text-lg mt-1"
          />
        </label>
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

      <button
        onClick={() => {
          if (confirm("Reset everything? All plans, checks and stats will be deleted from this phone.")) {
            resetAll();
            onReset();
          }
        }}
        className="w-full py-4 rounded-2xl bg-red-50 text-red-600 font-semibold"
      >
        Reset my data
      </button>
    </div>
  );
}
