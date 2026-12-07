import { useState, useEffect, useCallback, useMemo } from "react";
import type { Plan, Settings, LogEntry, CheckResult, Decision, MoneyProfile, Provider, BuyAssessment } from "./types";
import {
  loadPlans, savePlans, loadSettings, saveSettings, loadLog, saveLog, defaultSettings,
  loadMoney, saveMoney, emptyMoney, loadProviders, saveProviders, loadPaid, savePaid, loadBuyLog, saveBuyLog, uid,
} from "./lib/storage";
import { migratePlans, snapshot, ymd } from "./lib/money";
import { samplePlans } from "./lib/sample";
import { DEFAULT_PROVIDERS } from "./lib/providers";
import OverviewView from "./components/OverviewView";
import MoneyView from "./components/MoneyView";
import BuyView from "./components/BuyView";
import CalendarView from "./components/CalendarView";
import PlansView from "./components/PlansView";
import AskView from "./components/AskView";
import LogView from "./components/LogView";
import SettingsView from "./components/SettingsView";
import WelcomeGuide from "./components/WelcomeGuide";
import ChallengeView from "./components/ChallengeView";
import StartScreen from "./components/StartScreen";
import Avatar from "./components/Avatar";

type Tab = "overview" | "money" | "plans" | "buy" | "calendar" | "ask" | "challenge" | "log" | "settings";
const MORE_TABS: Tab[] = ["ask", "log", "challenge", "settings"];

/** Settings keeps take-home and must-pay totals for the older screens; My Money's lists are the source. */
function totalsFor(m: MoneyProfile) {
  return {
    takeHome: Math.round(m.incomes.reduce((s, i) => s + i.amount, 0) * 100) / 100,
    fixedCosts: Math.round(m.bills.reduce((s, b) => s + b.amount, 0) * 100) / 100,
  };
}

export default function App() {
  const [tab, setTab] = useState<Tab>("overview");
  const [plans, setPlansState] = useState<Plan[]>([]);
  const [settings, setSettingsState] = useState<Settings>(defaultSettings);
  const [log, setLogState] = useState<LogEntry[]>([]);
  const [money, setMoneyState] = useState<MoneyProfile>(emptyMoney);
  const [providers, setProvidersState] = useState<Provider[]>(DEFAULT_PROVIDERS);
  const [paidList, setPaidList] = useState<string[]>([]);
  const [buyLog, setBuyLogState] = useState<BuyAssessment[]>([]);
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
    const st = loadSettings();
    let m = loadMoney();
    const now = new Date().toISOString();
    // Carry the start screen's two numbers into My Money the first time.
    if (!m.incomes.length && st.takeHome > 0) m = { ...m, incomes: [{ id: uid(), name: "Take-home pay", amount: st.takeHome, day: null }] };
    if (!m.bills.length && st.fixedCosts > 0) m = { ...m, bills: [{ id: uid(), name: "Must-pay costs", kind: "essential", amount: st.fixedCosts, day: null, addedAt: now }] };
    const mp = migratePlans(loadPlans());
    if (mp.changed) savePlans(mp.plans);
    saveMoney(m);
    /* eslint-disable react-hooks/set-state-in-effect */
    setMoneyState(m);
    setPlansState(mp.plans);
    setSettingsState(st);
    setLogState(loadLog());
    setProvidersState(loadProviders());
    setPaidList(loadPaid());
    setBuyLogState(loadBuyLog());
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [tab]);

  const setPlans = (p: Plan[]) => { setPlansState(p); savePlans(p); };
  const setLog = (l: LogEntry[]) => { setLogState(l); saveLog(l); };
  const setProviders = (p: Provider[]) => { setProvidersState(p); saveProviders(p); };
  const setBuyLog = (l: BuyAssessment[]) => { setBuyLogState(l); saveBuyLog(l); };
  const togglePaid = (key: string) => {
    const next = paidList.includes(key) ? paidList.filter((k) => k !== key) : [...paidList, key];
    setPaidList(next);
    savePaid(next);
  };

  function setMoney(m: MoneyProfile) {
    setMoneyState(m);
    saveMoney(m);
    const t = totalsFor(m);
    const s = { ...settings, ...t };
    setSettingsState(s);
    saveSettings(s);
  }

  /** Edits from the start screen / settings: only allowed while My Money has at most one item per list. */
  const setSettings = (s: Settings) => {
    let m = money;
    if (s.takeHome !== settings.takeHome && m.incomes.length <= 1) {
      const cur = m.incomes[0];
      m = { ...m, incomes: s.takeHome > 0 ? [{ id: cur?.id ?? uid(), name: cur?.name ?? "Take-home pay", amount: s.takeHome, day: cur?.day ?? null }] : [] };
    }
    if (s.fixedCosts !== settings.fixedCosts && m.bills.length <= 1) {
      const cur = m.bills[0];
      m = {
        ...m,
        bills: s.fixedCosts > 0
          ? [{ id: cur?.id ?? uid(), name: cur?.name ?? "Must-pay costs", kind: cur?.kind ?? "essential", amount: s.fixedCosts, day: cur?.day ?? null, addedAt: cur?.addedAt ?? new Date().toISOString() }]
          : [],
      };
    }
    if (m !== money) { setMoneyState(m); saveMoney(m); }
    const next = { ...s, ...totalsFor(m) };
    setSettingsState(next);
    saveSettings(next);
  };

  const todayKey = ymd(new Date());
  const paid = useMemo(() => new Set(paidList), [paidList]);
  // todayKey makes the numbers roll over when the date changes.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const ctx = useMemo(() => ({ money, plans, paid, today: new Date() }), [money, plans, paid, todayKey]);
  const snap = useMemo(() => snapshot(ctx), [ctx]);
  const lockedMoney = money.incomes.length > 1 || money.bills.length > 1;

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
    { key: "overview", label: "Home", icon: "🏠" },
    { key: "money", label: "Money", icon: "💰" },
    { key: "plans", label: "BNPL", icon: "📋" },
    { key: "buy", label: "Buy?", icon: "🛒" },
    { key: "calendar", label: "Calendar", icon: "📅" },
    { key: "ask", label: "More", icon: "⋯" },
  ];
  const moreTabs: { key: Tab; label: string }[] = [
    { key: "ask", label: "Future You" },
    { key: "log", label: "Log" },
    { key: "challenge", label: "Challenge" },
    { key: "settings", label: "Settings" },
  ];
  const isMore = MORE_TABS.includes(tab);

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
          locked={lockedMoney}
          onAddPlans={() => { enterApp("plans"); if (plans.length === 0) setAddPlanSignal((n) => n + 1); }}
          onOpenPlanner={() => enterApp("buy")}
          onOpenOverview={() => enterApp("overview")}
          onOpenMoney={() => enterApp("money")}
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
        {isMore && (
          <div className="flex gap-2 overflow-x-auto pb-3 -mx-1 px-1" role="tablist" aria-label="More">
            {moreTabs.map((t) => (
              <button
                key={t.key}
                role="tab"
                aria-selected={tab === t.key}
                onClick={() => setTab(t.key)}
                className={`shrink-0 px-3 py-2 rounded-full text-sm border ${tab === t.key ? "bg-ink text-white border-ink" : "bg-white border-stone-300"}`}
              >
                {t.label}
              </button>
            ))}
          </div>
        )}
        <div hidden={tab !== "overview"}>
          <OverviewView snap={snap} settings={settings} active={tab === "overview" && screen === "app"} goTo={(t) => setTab(t === "bnpl" ? "plans" : t)} />
        </div>
        <div hidden={tab !== "money"}>
          <MoneyView
            money={money}
            setMoney={setMoney}
            snap={snap}
            onLoadSample={(m) => { setMoney(m); if (plans.length === 0) setPlans(samplePlans()); }}
          />
        </div>
        <div hidden={tab !== "buy"}>
          <BuyView
            ctx={ctx}
            money={money}
            providers={providers}
            settings={settings}
            plans={plans}
            setPlans={setPlans}
            buyLog={buyLog}
            setBuyLog={setBuyLog}
            goToMoney={() => setTab("money")}
          />
        </div>
        <div hidden={tab !== "calendar"}>
          <CalendarView snap={snap} paid={paid} togglePaid={togglePaid} goToMoney={() => setTab("money")} />
        </div>
        <div hidden={tab !== "plans"}>
          <PlansView
            plans={plans}
            setPlans={setPlans}
            settings={settings}
            goToSettings={() => setTab("money")}
            openAddSignal={addPlanSignal}
            providers={providers}
            setProviders={setProviders}
            paid={paid}
          />
        </div>
        <div hidden={tab !== "ask"}>
          <AskView
            plans={plans}
            settings={settings}
            setPlans={setPlans}
            onChecked={onChecked}
            onDecision={handleDecision}
            goToSettings={() => setTab("money")}
          />
        </div>
        <div hidden={tab !== "challenge"}>
          <ChallengeView
            settings={settings}
            plans={plans}
            goToSettings={() => setTab("money")}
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
            goToMoney={() => setTab("money")}
            onReset={() => {
              setPlansState([]); setLogState([]); setSettingsState(defaultSettings);
              setMoneyState(emptyMoney); setPaidList([]); setBuyLogState([]); setProvidersState(DEFAULT_PROVIDERS);
            }}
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
            aria-current={(t.key === "ask" ? isMore : tab === t.key) ? "page" : undefined}
            className={`flex-1 py-2.5 text-[11px] font-medium ${
              (t.key === "ask" ? isMore : tab === t.key) ? "text-accent-700 border-t-2 border-accent-600 -mt-px" : "text-stone-600"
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
