import Avatar from "./Avatar";

export default function WelcomeGuide({ onClose }: { onClose: () => void }) {
  const steps = [
    {
      n: "1",
      title: "Set your money basics",
      body: "In Settings, add how much money you get each month and how much is already spent (rent, bills, transport). Esok works out what's left to play with.",
    },
    {
      n: "2",
      title: "List your PayLater plans",
      body: "In Plans, add every pay-later you're still paying off. You'll see the total due and the next 6 months at a glance.",
    },
    {
      n: "3",
      title: "Check before you tap Pay Later",
      body: "In Check, type the item and price. Esok shows if it's fine, tight, or risky — and Future You (you, 7 years older) will explain why, out loud if you like.",
    },
    {
      n: "4",
      title: "Log what you decided",
      body: "Tap Bought it, Saved first, or Skipped. Your Log keeps count and shows how much you didn't borrow.",
    },
  ];

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-3xl p-5 max-w-sm w-full max-h-[85vh] overflow-y-auto">
        <div className="flex items-center gap-3 mb-1">
          <Avatar size={48} />
          <div>
            <h2 className="text-lg font-bold">Hi, I'm Future You 👋</h2>
            <p className="text-xs text-stone-500">27 years old, 7 years from now</p>
          </div>
        </div>
        <p className="text-sm text-stone-600 mb-4">
          I help you decide before you tap "Pay Later". Here's how we work together:
        </p>
        <ol className="space-y-3 mb-5">
          {steps.map((s) => (
            <li key={s.n} className="flex gap-3">
              <span className="shrink-0 w-7 h-7 rounded-full bg-accent-100 text-accent-700 font-bold text-sm flex items-center justify-center">
                {s.n}
              </span>
              <div>
                <p className="font-semibold text-sm">{s.title}</p>
                <p className="text-sm text-stone-500">{s.body}</p>
              </div>
            </li>
          ))}
        </ol>
        <p className="text-xs text-stone-400 mb-4">
          🔒 Your data stays on this phone. Only numbers are sent to the AI — never your name or your list.
        </p>
        <button
          onClick={onClose}
          className="w-full py-4 rounded-2xl bg-accent-500 text-white font-semibold text-lg active:bg-accent-600"
        >
          Let's go
        </button>
      </div>
    </div>
  );
}
