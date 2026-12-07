import { rm } from "../lib/calc";
import { shortDate } from "../lib/money";

type Pt = { date: string; balance: number };

/**
 * Running balance over the next few months as a line. Optional second line
 * ("after") shows the same forecast with a purchase added.
 */
export default function CashflowChart({
  points,
  after,
  paydays = [],
  height = 150,
}: {
  points: Pt[];
  after?: Pt[];
  paydays?: string[];
  height?: number;
}) {
  if (points.length < 2) return null;
  const W = 340;
  const H = height;
  const padL = 4;
  const padR = 4;
  const padT = 14;
  const padB = 20;
  const all = [...points, ...(after ?? [])].map((p) => p.balance);
  const max = Math.max(...all, 0);
  const min = Math.min(...all, 0);
  const span = max - min || 1;
  const x = (i: number) => padL + (i / (points.length - 1)) * (W - padL - padR);
  const y = (v: number) => padT + ((max - v) / span) * (H - padT - padB);
  const path = (pts: Pt[]) => pts.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.balance).toFixed(1)}`).join(" ");
  const idx = new Map(points.map((p, i) => [p.date, i]));
  const months = points.filter((p) => p.date.endsWith("-01")).map((p) => ({ i: idx.get(p.date)!, label: shortDate(p.date).split(" ")[1] }));
  const low = (pts: Pt[]) => pts.reduce((a, b) => (b.balance < a.balance ? b : a));
  const lowBefore = low(points);
  const lowAfter = after ? low(after) : null;
  const summary =
    `Balance forecast for ${points.length} days. Lowest ${rm(lowBefore.balance)} on ${shortDate(lowBefore.date)}` +
    (lowAfter ? `; with this purchase, lowest ${rm(lowAfter.balance)} on ${shortDate(lowAfter.date)}.` : ".");

  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label={summary}>
        {months.map((m) => (
          <g key={m.i}>
            <line x1={x(m.i)} x2={x(m.i)} y1={padT} y2={H - padB} stroke="#e7e5e4" />
            <text x={x(m.i) + 3} y={H - 6} fontSize="10" fill="#78716c">{m.label}</text>
          </g>
        ))}
        {paydays.filter((d) => idx.has(d)).map((d) => (
          <text key={d} x={x(idx.get(d)!)} y={padT - 3} fontSize="9" textAnchor="middle" fill="#166534">pay</text>
        ))}
        <line x1={padL} x2={W - padR} y1={y(0)} y2={y(0)} stroke="#dc2626" strokeDasharray="4 3" strokeWidth="1" />
        <text x={W - padR} y={y(0) - 3} fontSize="9" textAnchor="end" fill="#dc2626">RM0</text>
        <path d={path(points)} fill="none" stroke={after ? "#a8a29e" : "#15803d"} strokeWidth="2" strokeLinejoin="round" />
        {after && <path d={path(after)} fill="none" stroke="#1b1b1f" strokeWidth="2.2" strokeLinejoin="round" />}
      </svg>
      <figcaption className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-stone-600 mt-1">
        {after ? (
          <>
            <span><span className="inline-block w-3 h-0.5 bg-stone-400 align-middle mr-1" />Without it (lowest {rm(lowBefore.balance)})</span>
            <span><span className="inline-block w-3 h-0.5 bg-ink align-middle mr-1" />With it (lowest {rm(lowAfter!.balance)})</span>
          </>
        ) : (
          <span>Lowest point: <b>{rm(lowBefore.balance)}</b> on {shortDate(lowBefore.date)}</span>
        )}
      </figcaption>
    </figure>
  );
}
