"use client";

import { useState, type ReactNode } from "react";

// stamps or points. switching here only changes which editor shows; nothing changes until they save
export function ProgramPicker({ current, stamps, points }: { current: "visit" | "spend"; stamps: ReactNode; points: ReactNode }) {
  const [type, setType] = useState(current);
  const card = (k: "visit" | "spend", mark: string, name: string, sub: string, best: string, tint: string) => (
    <button
      type="button"
      onClick={() => setType(k)}
      className={`flex items-start gap-3.5 rounded-2xl border-2 bg-white px-[18px] py-4 text-left transition ${type === k ? "border-ink" : "border-line hover:border-ink"}`}
    >
      <span className={`flex size-10 shrink-0 items-center justify-center rounded-xl text-[15px] font-black ${tint}`}>{mark}</span>
      <span className="flex flex-col gap-0.5">
        <span className="flex items-center gap-2 text-[15px] font-bold">
          {name}
          {current === k && <span className="rounded-full bg-sage-soft px-2 py-0.5 text-[10px] font-bold text-sage-ink">Live now</span>}
        </span>
        <span className="text-xs leading-snug text-muted">{sub}</span>
        <span className="text-[11px] font-bold text-sage-ink">{best}</span>
      </span>
    </button>
  );
  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-2">
        {card("visit", "S", "Stamps per visit", "One stamp each visit, one reward at the end. Simple and fast at the counter.", "Best for cafés, boba, bakeries", "bg-blue-soft text-blue-ink")}
        {card("spend", "P", "Points per dollar", "Customers earn on what they spend and pick from a ladder of rewards.", "Best for restaurants and bigger checks", "bg-sand-soft text-sand-ink")}
      </div>
      {type === "visit" ? stamps : points}
    </div>
  );
}
