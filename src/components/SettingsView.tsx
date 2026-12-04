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
        <p className="text-sm text-stone-600">
          Esok uses these two numbers to know how much you can afford each month.
        </p>
        <label className="block text-sm text-stone-600">
          Money you get each month (RM) — after tax, what actually lands in your account
          <input
            type="number" inputMode="decimal" value={settings.takeHome || ""}
            min={0}
            onChange={(e) => setSettings({ ...settings, takeHome: Math.max(0, Number(e.target.value) || 0) })}
            className="w-full border rounded-xl px-3 py-3 text-lg mt-1"
          />
        </label>
        <label className="block text-sm text-stone-600">
          Money that's already spent each month (RM) — rent, bills, transport, food you can't skip
          <input
            type="number" inputMode="decimal" value={settings.fixedCosts || ""}
            min={0}
            onChange={(e) => setSettings({ ...settings, fixedCosts: Math.max(0, Number(e.target.value) || 0) })}
            className="w-full border rounded-xl px-3 py-3 text-lg mt-1"
          />
        </label>
        <p className="text-sm bg-stone-50 rounded-xl p-3">
          👉 Spare money: <span className="font-semibold text-accent-700">{rm(Math.max(0, settings.takeHome - settings.fixedCosts))}</span> a month — this is what pay-later instalments eat into.
        </p>
        {settings.takeHome > 0 && settings.fixedCosts > settings.takeHome && (
          <p className="text-sm bg-red-50 text-red-700 rounded-xl p-3">
            ⚠️ Your must-pay costs are {rm(settings.fixedCosts - settings.takeHome)} more than what you get each month, so
            any new pay-later will be risky. Double-check these numbers.
          </p>
        )}
      </div>

      <div className="bg-white rounded-2xl p-4 shadow-sm">
        <h2 className="font-semibold mb-2" id="lang-title">Future You speaks</h2>
        <div className="grid grid-cols-3 gap-2" role="group" aria-labelledby="lang-title">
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
              aria-pressed={settings.language === v}
              className={`py-3 rounded-xl text-sm font-semibold border ${
                settings.language === v ? "bg-accent-600 text-white border-accent-600" : "border-stone-300"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-2xl p-4 shadow-sm flex items-center gap-3">
        <div className="flex-1">
          <h2 className="font-semibold" id="roast-title">🔥 Roast me when I overspend</h2>
          <p className="text-sm text-stone-600" id="roast-desc">
            Future You gets a bit cheeky when a buy goes over budget. All in good fun, never mean.
          </p>
        </div>
        <button
          role="switch"
          aria-checked={settings.roast}
          aria-labelledby="roast-title"
          aria-describedby="roast-desc"
          onClick={() => setSettings({ ...settings, roast: !settings.roast })}
          className={`shrink-0 w-14 h-8 rounded-full p-1 transition-colors ${settings.roast ? "bg-accent-600" : "bg-stone-300"}`}
        >
          <span className={`block w-6 h-6 rounded-full bg-white shadow transition-transform ${settings.roast ? "translate-x-6" : ""}`} />
        </button>
      </div>

      <div className="bg-white rounded-2xl p-4 shadow-sm">
        <h2 className="font-semibold mb-1">Privacy</h2>
        <p className="text-sm text-stone-600">
          Your plans and money numbers stay on your phone only. When you ask Future You, only the
          numbers (amounts, months, percentages) and the questions you type are sent to the AI — never
          your name, what you're buying, or your list of plans.
        </p>
      </div>

      <div className="bg-white rounded-2xl p-4 shadow-sm">
        <h2 className="font-semibold mb-1">Start fresh</h2>
        <p className="text-sm text-stone-600 mb-3">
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
