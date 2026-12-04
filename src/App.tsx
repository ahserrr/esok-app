import { useState, useEffect, useCallback } from "react";
import type { Plan, Settings, LogEntry, CheckResult, Decision } from "./types";
import { loadPlans, savePlans, loadSettings, saveSettings, loadLog, saveLog, defaultSettings } from "./lib/storage";
import PlansView from "./components/PlansView";
import AskView from "./components/AskView";
import LogView from "./components/LogView";
import SettingsView from "./components/SettingsView";
import WelcomeGuide from "./components/WelcomeGuide";
import ChallengeView from "./components/ChallengeView";
import StartScreen from "./components/StartScreen";
import Avatar from "./components/Avatar";

type Tab = "plans" | "ask" | "challenge" | "log" | "settings";

export default function App() {
  const [tab, setTab] = useState<Tab>("plans");
  const [plans, setPlansState] = useState<Plan[]>([]);
  const [settings, setSettingsState] = useState<Settings>(defaultSettings);
  const [log, setLogState] = useState<LogEntry[]>([]);
  const [showGuide, setShowGuide] = useState(false);
  const [screen, setScreen] = useState<"start" | "app">(() =>
    localStorage.getItem("esok.seenStart") || new URLSearchParams(location.search).has("app") ? "app" : "start",
  );
  const [autoChallenge, setAutoChallenge] = useState<"demo" | "mine" | null>(null);
  const [addPlanSignal, setAddPlanSignal] = useState(0);
  const [largeText, setLargeText] = useState(() => localStorage.getItem("esok.largeText") === "1");

  useEffect(() => {
    document.documentElement.classList.toggle("large-text", largeText);
    localStorage.setItem("esok.largeText", largeText ? "1" : "0");
  }, [largeText]);

  useEffect(() => {
    // Judge demo straight from a link: esok.vercel.app/?judge
    if (new URLSearchParams(location.search).has("judge")) startJudge();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    setPlansState(loadPlans());
    setSettingsState(loadSettings());
    setLogState(loadLog());
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [tab]);

  const setPlans = (p: Plan[]) => { setPlansState(p); savePlans(p); };
  const setSettings = (s: Settings) => { setSettingsState(s); saveSettings(s); };
  const setLog = (l: LogEntry[]) => { setLogState(l); saveLog(l); };

  function enterApp(t: Tab) {
    localStorage.setItem("esok.seenStart", "1");
    localStorage.setItem("esok.seenGuide", "1");
    setScreen("app");
    setTab(t);
  }

  function startJudge() {
    setLargeText(true);
    setAutoChallenge("demo");
    enterApp("challenge");
  }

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
    { key: "challenge", label: "Challenge", icon: "🎯" },
    { key: "settings", label: "Settings", icon: "⚙️" },
  ];

  const header = (
    <header className="flex items-center gap-2 px-4 pt-4 pb-3 max-w-6xl mx-auto">
      <button onClick={() => setScreen("start")} className="flex items-center gap-2 mr-auto" aria-label="Esok home">
        <Avatar size={40} animated />
        <span className="text-left">
          <span className="block font-display text-xl font-extrabold leading-none">Esok</span>
          <span className="hidden sm:block text-[11px] text-stone-600">Your future self, 7 years older</span>
        </span>
      </button>
      <div className="flex rounded-full border border-stone-300 bg-white p-0.5 text-xs font-bold" role="group" aria-label="Future You's language">
        {([["en", "EN"], ["bm", "BM"], ["manglish", "MY"]] as const).map(([v, l]) => (
          <button
            key={v}
            onClick={() => setSettings({ ...settings, language: v })}
            aria-pressed={settings.language === v}
            title={{ en: "English", bm: "Bahasa Melayu", manglish: "Manglish" }[v]}
            className={`w-9 h-9 rounded-full ${settings.language === v ? "bg-ink text-white" : "text-stone-700"}`}
          >
            {l}
          </button>
        ))}
      </div>
      <button
        onClick={() => setLargeText(!largeText)}
        aria-pressed={largeText}
        title="Larger text"
        className={`w-10 h-10 rounded-full border border-stone-300 text-sm font-bold ${largeText ? "bg-ink text-white" : "bg-white"}`}
      >
        <span aria-hidden="true">AA</span>
        <span className="sr-only">Larger text</span>
      </button>
      <button
        onClick={() => setShowGuide(true)}
        aria-label="How Esok works"
        className="w-10 h-10 rounded-full border border-stone-300 bg-white text-stone-700 font-bold"
      >
        ?
      </button>
    </header>
  );

  if (screen === "start") {
    return (
      <>
        {header}
        <StartScreen
          settings={settings}
          setSettings={setSettings}
          plansCount={plans.length}
          onAddPlans={() => { enterApp("plans"); if (plans.length === 0) setAddPlanSignal((n) => n + 1); }}
          onOpenPlanner={() => enterApp("ask")}
          onChallenge={() => enterApp("challenge")}
          onJudge={startJudge}
        />
        {showGuide && <WelcomeGuide onClose={closeGuide} />}
      </>
    );
  }

  return (
    <div className="min-h-screen" style={{ paddingBottom: "calc(6rem + env(safe-area-inset-bottom))" }}>
      {header}
      <div className="max-w-md mx-auto">
      {/* Views stay mounted so switching tabs never wipes a check or a chat. */}
      <main className="px-4">
        <div hidden={tab !== "plans"}>
          <PlansView plans={plans} setPlans={setPlans} settings={settings} goToSettings={() => setTab("settings")} openAddSignal={addPlanSignal} />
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
        <div hidden={tab !== "challenge"}>
          <ChallengeView
            settings={settings}
            plans={plans}
            goToSettings={() => setTab("settings")}
            autoStart={autoChallenge}
            onStarted={() => setAutoChallenge(null)}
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
      </div>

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
