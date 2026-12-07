import type { Settings } from "../types";
import { resetAll } from "../lib/storage";
import { rm } from "../lib/calc";

export default function SettingsView({
  settings,
  setSettings,
  onReset,
  goToMoney,
}: {
  settings: Settings;
  setSettings: (s: Settings) => void;
  onReset: () => void;
  goToMoney: () => void;
}) {
  return (
    <div className="space-y-4">
      <button onClick={goToMoney} className="w-full card p-4 flex items-center gap-3 text-left">
        <span className="text-xl" aria-hidden="true">💰</span>
        <span className="flex-1 text-sm">
          <span className="block font-semibold">Your money basics</span>
          <span className="block text-stone-600">
            {rm(settings.takeHome)} income · {rm(settings.fixedCosts)} monthly costs · {rm(Math.max(0, settings.takeHome - settings.fixedCosts))} spare. Edit these in My Money.
          </span>
        </span>
        <span className="text-sm font-semibold underline">Open</span>
      </button>

      <div className="card p-4">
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

      <div className="card p-4 flex items-center gap-3">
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

      <div className="card p-4">
        <h2 className="font-semibold mb-1">Privacy</h2>
        <p className="text-sm text-stone-600">
          Your plans and money numbers stay on your phone only. When Esok asks the AI, it sends only
          totals it has calculated (amounts, dates, months, percentages, provider names like SPayLater) and the
          questions you type. Never your name, what you're buying, or the names of your accounts and bills.
        </p>
      </div>

      <div className="card p-4">
        <h2 className="font-semibold mb-1">Start fresh</h2>
        <p className="text-sm text-stone-600 mb-3">
          Deletes every plan, money entry, check and stat from this phone. This can't be undone.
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
