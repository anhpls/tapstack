import type { HourRow } from "@/lib/data/analytics";
import { hourLabel } from "@/lib/utils/tz";

const W = 1000;
const H = 115; // short and wide so it doesnt eat the page
const PAD = 34; // room on both sides so the first and last hour labels stay inside the card

// today's running total vs the usual range for this weekday, plus where today is headed
export function TodayChart({ rows, now }: { rows: HourRow[]; now: number }) {
  // only chart the hours the shop is actually busy (plus a little padding)
  const active = rows.filter((r) => r.typical > 0 || r.today > 0).map((r) => r.hour);
  const start = active.length ? Math.max(0, Math.min(...active) - 1) : 7;
  const end = active.length ? Math.min(24, Math.max(...active) + 2) : 20;

  const byHour = new Map(rows.map((r) => [r.hour, r]));
  const sum = (key: "today" | "typical" | "low" | "high", until: number) => {
    // running total up to a point in time, counting part of the current hour
    let total = 0;
    for (let h = start; h < until; h++) {
      const r = byHour.get(Math.floor(h));
      const part = Math.min(1, until - h);
      total += (r?.[key] ?? 0) * part;
    }
    return total;
  };

  const todayTotal = rows.reduce((a, r) => a + r.today, 0);
  const typicalNow = sum("typical", now);
  const typicalEnd = sum("typical", end);
  const onPace = Math.round(todayTotal + Math.max(0, typicalEnd - typicalNow));
  const ahead = typicalNow >= 1 ? (todayTotal - typicalNow) / typicalNow : null;

  const max = Math.max(sum("high", end), onPace, todayTotal, 1) * 1.15;
  const x = (h: number) => PAD + ((h - start) / (end - start)) * (W - PAD * 2);
  const y = (v: number) => H - 15 - (v / max) * (H - 30);
  const line = (pts: [number, number][]) => pts.map(([a, b], i) => `${i ? "L" : "M"}${a.toFixed(1)} ${b.toFixed(1)}`).join(" ");

  const steps: number[] = [];
  for (let h = start; h <= end; h += 0.5) steps.push(h);
  const clampedNow = Math.min(Math.max(now, start), end);
  const past = steps.filter((h) => h < clampedNow).concat(clampedNow);

  const band = line([...steps.map((h) => [x(h), y(sum("high", h))] as [number, number]), ...steps.slice().reverse().map((h) => [x(h), y(sum("low", h))] as [number, number])]) + " Z";
  const typical = line(steps.map((h) => [x(h), y(sum("typical", h))]));
  // today: actual visits so far, with the head at the live total
  const actualPts = past.map((h, i) => [x(h), y(i === past.length - 1 ? todayTotal : sum("today", h))] as [number, number]);
  const head = actualPts[actualPts.length - 1];
  const forecast = line([head, ...steps.filter((h) => h > clampedNow).map((h) => [x(h), y(todayTotal + sum("typical", h) - typicalNow)] as [number, number])]);

  const ticks: number[] = [];
  for (let h = Math.ceil(start); h <= end; h += 2) ticks.push(h);

  return (
    <section aria-label="Today versus a typical day" className="flex flex-col gap-4 rounded-[18px] border border-line bg-white px-5 pb-3.5 pt-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <p className="text-xs font-bold uppercase tracking-wider text-muted">Today so far</p>
          <p className="flex items-baseline gap-3">
            <span className="text-4xl font-extrabold leading-none tracking-tighter tabular-nums">{todayTotal}</span>
            <span className="text-base font-semibold text-muted">visit{todayTotal === 1 ? "" : "s"}</span>
          </p>
          <p className={`text-sm font-semibold ${ahead === null ? "text-muted" : ahead >= 0 ? "text-sage-ink" : "text-rose-ink"}`}>
            {ahead === null
              ? "Not enough history yet to compare this hour"
              : `${Math.abs(Math.round(ahead * 100))}% ${ahead >= 0 ? "ahead of" : "behind"} a typical day at this hour`}
          </p>
        </div>
        <div className="flex flex-wrap gap-5 text-[13px] text-ink-soft">
          <span className="flex items-center gap-2"><span className="h-[3px] w-[18px] rounded-full bg-ink" />Today</span>
          <span className="flex items-center gap-2"><span className="h-2.5 w-[18px] rounded-[3px] bg-sage-soft" />Typical range</span>
          <span className="flex items-center gap-2"><span className="w-[18px] border-t-2 border-dashed border-sage" />Rest of day</span>
        </div>
      </div>

      <svg viewBox={`0 0 ${W} ${H + 20}`} role="img" aria-label="Running total of visits today against the usual range" className="block h-auto w-full">
        <path d={band} className="fill-sage-soft" />
        <path d={typical} fill="none" className="stroke-[#C9D6CF]" strokeWidth={2} />
        <path d={forecast} fill="none" className="stroke-sage" strokeWidth={2.5} strokeDasharray="6 7" strokeLinecap="round" />
        <path d={line(actualPts)} fill="none" className="animate-draw stroke-ink" strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray={1} />
        <line x1={head[0]} x2={head[0]} y1={8} y2={H - 10} className="stroke-line" strokeWidth={1.5} strokeDasharray="3 4" />
        <circle cx={head[0]} cy={head[1]} r={6} className="fill-ink stroke-white" strokeWidth={3} />
        {ticks.map((h) => (
          <text key={h} x={x(h)} y={H + 16} textAnchor="middle" className="fill-muted text-[12px] font-semibold">
            {hourLabel(h % 24)}
          </text>
        ))}
      </svg>

      <p className="text-sm text-ink-soft">
        {typicalEnd >= 1 ? (
          <>On pace for <strong className="text-ink">about {onPace} visits</strong> by close, based on the last 4 weeks.</>
        ) : (
          "Once you have a few weeks of visits, this shows where today is headed."
        )}
      </p>
    </section>
  );
}
