import { useState, useEffect, useCallback } from "react";
import type { Plan, Settings, LogEntry, CheckResult, Decision } from "./types";
import { loadPlans, savePlans, loadSettings, saveSettings, loadLog, saveLog, defaultSettings } from "./lib/storage";
import PlansView from "./components/PlansView";
import AskView from "./components/AskView";
import LogView from "./components/LogView";
import SettingsView from "./components/SettingsView";
import WelcomeGuide from "./components/WelcomeGuide";
import Avatar from "./components/Avatar";

type Tab = "plans" | "ask" | "log" | "settings";

export default function App() {
  const [tab, setTab] = useState<Tab>("plans");
  const [plans, setPlansState] = useState<Plan[]>([]);
  const [settings, setSettingsState] = useState<Settings>(defaultSettings);
  const [log, setLogState] = useState<LogEntry[]>([]);
  const [showGuide, setShowGuide] = useState(false);

  useEffect(() => {
    setPlansState(loadPlans());
    setSettingsState(loadSettings());
    setLogState(loadLog());
    if (!localStorage.getItem("esok.seenGuide")) setShowGuide(true);
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [tab]);

  const setPlans = (p: Plan[]) => { setPlansState(p); savePlans(p); };
  const setSettings = (s: Settings) => { setSettingsState(s); saveSettings(s); };
  const setLog = (l: LogEntry[]) => { setLogState(l); saveLog(l); };

  const closeGuide = useCallback(() => {
    localStorage.setItem("esok.seenGuide", "1");
    setShowGuide(false);
  }, []);

  function onChecked(r: CheckResult) {
    setLogState((prev) => {
      const next = [
        { id: Date.now().toString(36), result: r, decision: null, createdAt: new Date().toISOString() },
        ...prev,
      ];
      saveLog(next);
      return next;
    });
  }

  function handleDecision(d: Decision) {
    setLogState((prev) => {
      const pending = prev.find((e) => e.decision === null);
      if (!pending) return prev;
      const next = prev.map((e) => (e.id === pending.id ? { ...e, decision: d } : e));
      saveLog(next);
      return next;
    });
  }

  const tabs: { key: Tab; label: string; icon: string }[] = [
    { key: "plans", label: "Plans", icon: "📋" },
    { key: "ask", label: "Ask", icon: "💬" },
    { key: "log", label: "Log", icon: "📓" },
    { key: "settings", label: "Settings", icon: "⚙️" },
  ];

  return (
    <div className="max-w-md mx-auto min-h-screen" style={{ paddingBottom: "calc(6rem + env(safe-area-inset-bottom))" }}>
      <header className="flex items-center gap-3 px-4 pt-5 pb-3">
        <Avatar size={44} animated />
        <div className="flex-1">
          <h1 className="text-xl font-bold leading-tight">Esok</h1>
          <p className="text-xs text-stone-600">Your future self, 7 years older</p>
        </div>
        <button
          onClick={() => setShowGuide(true)}
          aria-label="How Esok works"
          className="w-11 h-11 rounded-full bg-stone-100 text-stone-700 font-bold active:bg-stone-200"
        >
          ?
        </button>
      </header>

      {/* Views stay mounted so switching tabs never wipes a check or a chat. */}
      <main className="px-4">
        <div hidden={tab !== "plans"}>
          <PlansView plans={plans} setPlans={setPlans} settings={settings} />
        </div>
        <div hidden={tab !== "ask"}>
          <AskView
            plans={plans}
            settings={settings}
            setPlans={setPlans}
            onChecked={onChecked}
            onDecision={handleDecision}
            goToSettings={() => setTab("settings")}
          />
        </div>
        <div hidden={tab !== "log"}>
          <LogView log={log} setLog={setLog} goToAsk={() => setTab("ask")} />
        </div>
        <div hidden={tab !== "settings"}>
          <SettingsView
            settings={settings}
            setSettings={setSettings}
            onReset={() => { setPlansState([]); setLogState([]); setSettingsState(defaultSettings); }}
          />
        </div>
      </main>

      <nav
        aria-label="Main"
        className="fixed bottom-0 inset-x-0 z-40 bg-white border-t flex max-w-md mx-auto"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            aria-current={tab === t.key ? "page" : undefined}
            className={`flex-1 py-2.5 text-xs font-medium ${
              tab === t.key ? "text-accent-700 border-t-2 border-accent-600 -mt-px" : "text-stone-600"
            }`}
          >
            <span className="block text-lg leading-tight" aria-hidden="true">{t.icon}</span>
            {t.label}
          </button>
        ))}
      </nav>

      {showGuide && <WelcomeGuide onClose={closeGuide} />}
    </div>
  );
}
