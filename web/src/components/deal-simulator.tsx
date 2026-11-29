"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export type SimInputs = {
  baseline: { quiet: number; weekend: number; all: number }; // normal visits per day in each slot
  liftByMult: Record<number, number>; // 2 -> 0.15 means 2x deals usually add 15%
  fromHistory: boolean; // true when the lifts came from this shop's own past deals
  newPerExtra: number; // new members per extra visit
  stampsPerVisit: number;
};

// yyyy-mm-ddThh:mm in the browser's local time, the format datetime-local inputs want
const toLocalInput = (d: Date) => {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};

// turn the plan into real start and end times, starting from the next matching day
function planWindow(slot: "quiet" | "weekend" | "all", days: number) {
  const start = new Date();
  start.setSeconds(0, 0);
  const daysUntil = (dow: number) => ((dow - start.getDay() + 7) % 7) || 7; // next one, never today
  if (slot === "quiet") {
    // one tuesday afternoon (repeating weekly hours come with offers later)
    start.setDate(start.getDate() + daysUntil(2));
    start.setHours(14, 0);
    const end = new Date(start);
    end.setHours(17, 0);
    return { start, end };
  }
  start.setDate(start.getDate() + (slot === "weekend" ? daysUntil(6) : 1)); // next saturday, or tomorrow
  start.setHours(0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + days);
  return { start, end };
}

const SLOTS = [
  { key: "quiet", label: "Quiet hours (Tue–Wed 2–5 PM)" },
  { key: "weekend", label: "Weekend" },
  { key: "all", label: "All week" },
] as const;

// "what if" planner: guesses what a deal would do from how this shop's past deals and normal days went
export function DealSimulator({ inputs }: { inputs: SimInputs }) {
  const router = useRouter();
  const [mult, setMult] = useState(2);
  const [slot, setSlot] = useState<(typeof SLOTS)[number]["key"]>("quiet");
  const [days, setDays] = useState(3);

  const perDay = inputs.baseline[slot];
  const fatigue = Math.pow(0.97, Math.max(0, days - 3)); // long deals stop feeling special
  const lift = (inputs.liftByMult[mult] ?? 0.12) * fatigue;
  const normal = perDay * days;
  const extra = Math.round(normal * lift);
  const bonus = Math.round((normal + extra) * inputs.stampsPerVisit * (mult - 1));
  const newM = Math.round(extra * inputs.newPerExtra);
  const perTen = bonus > 0 ? (extra / bonus) * 10 : 0;
  const verdict = perTen >= 3.5 ? "good" : perTen >= 2 ? "ok" : "bad";

  const pill = (on: boolean) =>
    `h-10 rounded-xl border px-3.5 text-sm font-bold transition-colors ${on ? "border-white bg-white text-ink" : "border-[#5E726D] text-white hover:border-white"}`;

  return (
    <section id="plan" aria-label="Plan a deal" className="flex flex-wrap gap-7 rounded-[18px] bg-deep px-5 py-4 text-white">
      <div className="flex min-w-[320px] flex-1 flex-col gap-5">
        <div>
          <p className="text-[13px] font-bold uppercase tracking-wider text-[#B7C3BE]">What if</p>
          <h2 className="mt-1 text-lg font-bold tracking-tight">Plan a deal before you run it</h2>
          <p className="mt-1 text-sm text-[#B7C3BE]">
            {inputs.fromHistory ? "Estimated from how your past deals and normal weeks went." : "Estimated from typical shops until you've run a few deals of your own."}
          </p>
        </div>

        <div className="flex flex-col gap-2">
          <p className="text-[13px] font-bold text-[#C9D6CF]">Stamps per purchase</p>
          <div role="tablist" aria-label="Multiplier" className="flex gap-2">
            {[2, 3, 4].map((m) => (
              <button key={m} role="tab" aria-selected={m === mult} onClick={() => setMult(m)} className={`${pill(m === mult)} min-w-16`}>
                {m}x
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <p className="text-[13px] font-bold text-[#C9D6CF]">When</p>
          <div role="tablist" aria-label="When" className="flex flex-wrap gap-2">
            {SLOTS.map((s) => (
              <button key={s.key} role="tab" aria-selected={s.key === slot} onClick={() => setSlot(s.key)} className={pill(s.key === slot)}>
                {s.label}
              </button>
            ))}
          </div>
        </div>

        <label className="flex flex-col gap-2">
          <span className="flex justify-between text-[13px] font-bold text-[#C9D6CF]">
            <span>How long</span>
            <span className="text-white">{days === 1 ? "1 day" : `${days} days`}</span>
          </span>
          <input type="range" min={1} max={21} value={days} onChange={(e) => setDays(Number(e.target.value))} className="w-full accent-white" />
        </label>
      </div>

      <div className="grid min-w-[320px] flex-1 content-start gap-3 sm:grid-cols-2">
        <Tile label="Extra visits" value={`+${extra}`} note={`likely ${Math.round(extra * 0.75)} to ${Math.round(extra * 1.25)}`} />
        <Tile label="New members" value={`+${newM}`} note="first time visitors" />
        <Tile label="Bonus stamps given" value={String(bonus)} note={`about ${Math.round(bonus / 10)} free rewards over time`} />
        <div className={`flex flex-col gap-1 rounded-[14px] px-4 py-3 ${verdict === "good" ? "bg-sage-soft text-sage-ink" : verdict === "ok" ? "bg-sand-soft text-sand-ink" : "bg-rose-soft text-rose-ink"}`}>
          <span className="text-[13px] font-semibold">Verdict</span>
          <span className="text-xl font-extrabold tracking-tight">{verdict === "good" ? "Worth it" : verdict === "ok" ? "Okay" : "Costs more than it brings"}</span>
          <span className="text-xs">
            {perTen.toFixed(1)} extra visits per 10 bonus stamps
            {verdict !== "good" && (mult > 2 ? ". Try 2x." : slot !== "quiet" ? ". Try quiet hours." : ".")}
          </span>
        </div>
        <button
          onClick={() => {
            // carry the plan over so the deals form opens filled in
            const { start, end } = planWindow(slot, days);
            const label = SLOTS.find((s) => s.key === slot)!.label.split(" (")[0];
            const p = new URLSearchParams({
              from: "plan",
              name: `${mult}x stamps · ${label}`,
              mult: String(mult),
              start: toLocalInput(start),
              end: toLocalInput(end),
            });
            router.push(`/business/deals?${p}`);
          }}
          className="justify-self-start rounded-full bg-white px-[18px] py-3 text-sm font-bold text-ink sm:col-span-2"
        >
          Set up this deal
        </button>
      </div>
    </section>
  );
}

function Tile({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="flex flex-col gap-1 rounded-[14px] bg-white px-4 py-3 text-ink">
      <span className="text-[13px] font-semibold text-muted">{label}</span>
      <span className="text-xl font-extrabold tracking-tight tabular-nums">{value}</span>
      <span className="text-xs text-muted">{note}</span>
    </div>
  );
}
