import { useEffect, useRef, useState, type ReactNode } from "react";

/** Bottom sheet dialog. Sits above the bottom nav so its buttons are never hidden. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.querySelector<HTMLElement>("input, button")?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-end justify-center" onClick={onClose}>
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="bg-white w-full max-w-md rounded-t-3xl p-5 space-y-3 max-h-[90vh] overflow-y-auto"
        style={{ paddingBottom: "calc(1.25rem + env(safe-area-inset-bottom))" }}
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="text-lg font-bold">{title}</h2>
        {children}
      </div>
    </div>
  );
}

export type FieldDef =
  | { key: string; label: string; type: "text"; placeholder?: string; required?: boolean }
  | { key: string; label: string; type: "money"; required?: boolean; hint?: string }
  | { key: string; label: string; type: "day"; noneLabel: string; hint?: string }
  | { key: string; label: string; type: "date" }
  | { key: string; label: string; type: "choice"; options: { value: string; label: string }[] };

type Values = Record<string, string | number | null | undefined>;

/** A small form driven by field definitions, used for every My Money list. */
export function ItemForm({
  title,
  fields,
  initial,
  onSave,
  onDelete,
  onClose,
  showIf,
}: {
  title: string;
  fields: FieldDef[];
  initial: Values;
  onSave: (v: Values) => void;
  onDelete?: () => void;
  onClose: () => void;
  showIf?: (key: string, v: Values) => boolean;
}) {
  const [v, setV] = useState<Values>(initial);
  const set = (k: string, x: Values[string]) => setV((p) => ({ ...p, [k]: x }));
  const visible = fields.filter((f) => !showIf || showIf(f.key, v));
  const errors: Record<string, string | null> = {};
  for (const f of visible) {
    const x = v[f.key];
    if (f.type === "text" && f.required && !String(x ?? "").trim()) errors[f.key] = "Required.";
    if (f.type === "money" && (f.required ?? true) && !(Number(x) > 0)) errors[f.key] = "Enter an amount more than RM0.";
    if (f.type === "money" && x != null && x !== "" && Number(x) < 0) errors[f.key] = "Can't be negative.";
    if (f.type === "day" && x != null && x !== "" && !(Number(x) >= 1 && Number(x) <= 31)) errors[f.key] = "Pick a day from 1 to 31.";
    if (f.type === "date" && !x) errors[f.key] = "Pick a date.";
  }
  const valid = Object.values(errors).every((e) => !e);

  return (
    <Sheet title={title} onClose={onClose}>
      {visible.map((f) => (
        <div key={f.key} className="block text-sm text-stone-700">
          <span className="font-semibold">{f.label}</span>
          {"hint" in f && f.hint && <span className="block text-xs text-stone-500">{f.hint}</span>}
          <div className="mt-1">
            {f.type === "text" && (
              <input
                aria-label={f.label}
                value={String(v[f.key] ?? "")}
                maxLength={40}
                placeholder={f.placeholder}
                onChange={(e) => set(f.key, e.target.value)}
                className="w-full border rounded-xl px-3 py-3 text-lg"
              />
            )}
            {f.type === "money" && (
              <span className="flex items-center rounded-xl border border-stone-300 bg-white focus-within:border-ink">
                <span className="pl-3 font-mono text-stone-500">RM</span>
                <input
                  aria-label={f.label}
                  type="number"
                  inputMode="decimal"
                  min={0}
                  value={v[f.key] == null ? "" : String(v[f.key])}
                  onChange={(e) => set(f.key, e.target.value)}
                  className="w-full bg-transparent px-2 py-3 text-lg outline-none"
                />
              </span>
            )}
            {f.type === "day" && (
              <div className="flex gap-2 items-center">
                <input
                  aria-label={f.label}
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={31}
                  placeholder="e.g. 25"
                  value={v[f.key] == null ? "" : String(v[f.key])}
                  onChange={(e) => set(f.key, e.target.value === "" ? null : e.target.value)}
                  className="w-28 border rounded-xl px-3 py-3 text-lg"
                />
                <button
                  type="button"
                  onClick={() => set(f.key, null)}
                  aria-pressed={v[f.key] == null || v[f.key] === ""}
                  className={`px-3 py-2 rounded-full text-sm border ${v[f.key] == null || v[f.key] === "" ? "bg-ink text-white border-ink" : "border-stone-300"}`}
                >
                  {f.noneLabel}
                </button>
              </div>
            )}
            {f.type === "date" && (
              <input
                aria-label={f.label}
                type="date"
                value={String(v[f.key] ?? "")}
                onChange={(e) => set(f.key, e.target.value)}
                className="w-full border rounded-xl px-3 py-3 text-lg"
              />
            )}
            {f.type === "choice" && (
              <div className="flex gap-2 flex-wrap" role="group" aria-label={f.label}>
                {f.options.map((o) => (
                  <button
                    key={o.value}
                    type="button"
                    onClick={() => set(f.key, o.value)}
                    aria-pressed={v[f.key] === o.value}
                    className={`px-3 py-2 rounded-full text-sm border ${v[f.key] === o.value ? "bg-accent-600 text-white border-accent-600" : "border-stone-300"}`}
                  >
                    {o.label}
                  </button>
                ))}
              </div>
            )}
          </div>
          {errors[f.key] && v[f.key] !== undefined && v[f.key] !== "" && <span className="block mt-1 text-sm text-red-700">{errors[f.key]}</span>}
        </div>
      ))}
      <button
        disabled={!valid}
        onClick={() => onSave(v)}
        className="w-full py-4 rounded-2xl bg-accent-600 text-white font-semibold text-lg disabled:opacity-40"
      >
        Save
      </button>
      <div className="flex gap-2">
        {onDelete && (
          <button onClick={onDelete} className="flex-1 py-3 rounded-2xl bg-red-50 text-red-700 font-medium">
            Delete
          </button>
        )}
        <button onClick={onClose} className="flex-1 py-3 text-stone-600 font-medium">
          Cancel
        </button>
      </div>
    </Sheet>
  );
}

export function Stat({ label, value, hint, tone = "ink" }: { label: string; value: string; hint?: string; tone?: "ink" | "accent" | "red" | "muted" }) {
  const color = { ink: "text-ink", accent: "text-accent-700", red: "text-red-700", muted: "text-stone-500" }[tone];
  return (
    <div className="rounded-xl bg-stone-50 p-3">
      <p className="text-xs text-stone-600">{label}</p>
      <p className={`text-xl font-bold ${color}`}>{value}</p>
      {hint && <p className="text-[11px] text-stone-500 leading-tight mt-0.5">{hint}</p>}
    </div>
  );
}

export function EstimateTag() {
  return <span className="tag border-amber-300 text-amber-800 bg-amber-50 ml-1 align-middle">estimate</span>;
}
