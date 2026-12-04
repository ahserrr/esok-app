import { useState, useEffect } from "react";
import type { Plan, Settings, LogEntry, CheckResult } from "./types";
import { loadPlans, savePlans, loadSettings, saveSettings, loadLog, saveLog, defaultSettings } from "./lib/storage";
import PlansView from "./components/PlansView";
import CheckView from "./components/CheckView";
import LogView from "./components/LogView";
import SettingsView from "./components/SettingsView";
import Avatar from "./components/Avatar";

type Tab = "plans" | "check" | "log" | "settings";

export default function App() {
  const [tab, setTab] = useState<Tab>("plans");
  const [plans, setPlansState] = useState<Plan[]>([]);
  const [settings, setSettingsState] = useState<Settings>(defaultSettings);
  const [log, setLogState] = useState<LogEntry[]>([]);

  useEffect(() => {
    setPlansState(loadPlans());
    setSettingsState(loadSettings());
    setLogState(loadLog());
  }, []);

  const setPlans = (p: Plan[]) => { setPlansState(p); savePlans(p); };
  const setSettings = (s: Settings) => { setSettingsState(s); saveSettings(s); };
  const setLog = (l: LogEntry[]) => { setLogState(l); saveLog(l); };

  function onChecked(r: CheckResult) {
    setLog([
      { id: Date.now().toString(36), result: r, decision: null, createdAt: new Date().toISOString() },
      ...log,
    ]);
    setTab("check");
  }

  function handleDecision(d: "bought" | "saved" | "skipped") {
    const pending = log.find((e) => e.decision === null);
    if (pending) setLog(log.map((e) => (e.id === pending.id ? { ...e, decision: d } : e)));
  }

  const tabs: { key: Tab; label: string }[] = [
    { key: "plans", label: "Plans" },
    { key: "check", label: "Check" },
    { key: "log", label: "Log" },
    { key: "settings", label: "Settings" },
  ];

  return (
    <div className="max-w-md mx-auto min-h-screen pb-24">
      <header className="flex items-center gap-3 px-4 pt-5 pb-3">
        <Avatar size={44} />
        <div>
          <h1 className="text-xl font-bold leading-tight">Esok</h1>
          <p className="text-xs text-stone-500">Your future self, 7 years older</p>
        </div>
      </header>

      <main className="px-4">
        {tab === "plans" && <PlansView plans={plans} setPlans={setPlans} />}
        {tab === "check" && (
          <CheckView
            plans={plans}
            settings={settings}
            setPlans={setPlans}
            onChecked={onChecked}
            onDecision={handleDecision}
          />
        )}
        {tab === "log" && <LogView log={log} setLog={setLog} />}
        {tab === "settings" && (
          <SettingsView
            settings={settings}
            setSettings={setSettings}
            onReset={() => { setPlansState([]); setLogState([]); setSettingsState(defaultSettings); }}
          />
        )}
      </main>

      <nav className="fixed bottom-0 inset-x-0 bg-white border-t flex max-w-md mx-auto">
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`flex-1 py-3 text-sm font-medium ${
              tab === t.key ? "text-accent-600 border-t-2 border-accent-500 -mt-px" : "text-stone-400"
            }`}
          >
            {t.label}
          </button>
        ))}
      </nav>
    </div>
  );
}
