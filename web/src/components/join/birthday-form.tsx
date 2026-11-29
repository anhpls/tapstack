"use client";

import { useState, useTransition } from "react";
import { Cake, Check } from "lucide-react";
import { saveBirthday } from "@/app/join/actions";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DAYS_IN = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

// optional ask right after joining. skip hides it, save shows a little confirmation
export function BirthdayForm({ hasOne }: { hasOne: boolean }) {
  const [month, setMonth] = useState(0);
  const [day, setDay] = useState(0);
  const [state, setState] = useState<"ask" | "saved" | "skipped">(hasOne ? "skipped" : "ask");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  if (state === "skipped") return null;
  if (state === "saved")
    return (
      <p className="mt-5 flex items-center justify-center gap-2 rounded-[14px] bg-sage-soft px-4 py-3 text-sm font-bold text-sage-ink">
        <Check className="size-4" aria-hidden />
        Birthday saved · {MONTHS[month - 1]} {day}
      </p>
    );

  const select = "w-full rounded-[10px] border border-line bg-white px-2.5 py-2.5 text-sm text-ink";
  return (
    <form
      className="mt-5 flex flex-col gap-2.5 rounded-[14px] bg-paper p-4 text-left"
      onSubmit={(e) => {
        e.preventDefault();
        if (!month || !day) return setError("Pick a month and day.");
        start(async () => {
          const err = await saveBirthday(month, day);
          if (err) setError(err);
          else setState("saved");
        });
      }}
    >
      <span className="flex items-center gap-2 text-sm font-bold text-ink">
        <Cake className="size-4 text-rose-ink" aria-hidden />
        Want a birthday treat? <span className="font-medium text-muted">Optional</span>
      </span>
      <div className="flex gap-2">
        <label className="flex flex-[1.4] flex-col gap-1 text-[11px] text-muted">
          Month
          <select value={month} onChange={(e) => setMonth(Number(e.target.value))} className={select}>
            <option value={0}>Month</option>
            {MONTHS.map((m, i) => (
              <option key={m} value={i + 1}>{m}</option>
            ))}
          </select>
        </label>
        <label className="flex flex-1 flex-col gap-1 text-[11px] text-muted">
          Day
          <select value={day} onChange={(e) => setDay(Number(e.target.value))} className={select}>
            <option value={0}>Day</option>
            {Array.from({ length: month ? DAYS_IN[month - 1] : 31 }, (_, i) => (
              <option key={i} value={i + 1}>{i + 1}</option>
            ))}
          </select>
        </label>
      </div>
      <span className="text-[11px] leading-snug text-muted">No year needed. Shops never see the date, only that it’s your birthday week.</span>
      {error && <span className="text-xs font-semibold text-rose-ink">{error}</span>}
      <div className="flex items-center gap-2">
        <button disabled={pending} className="h-10 flex-1 rounded-full bg-ink text-sm font-bold text-white disabled:opacity-50">
          {pending ? "Saving…" : "Save"}
        </button>
        <button type="button" onClick={() => setState("skipped")} className="px-3 text-sm font-bold text-muted hover:text-ink">
          Skip
        </button>
      </div>
    </form>
  );
}
