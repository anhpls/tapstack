"use client";

import { useState, useTransition } from "react";
import { decideIdea } from "@/app/business/night-shift/actions";
import type { Idea } from "@/lib/data/night-shift";

const MARK: Record<string, [string, string]> = {
  boost: ["2x", "bg-sand-soft text-sand-ink"],
  offer: ["%", "bg-rose-soft text-rose-ink"],
  birthday: ["🎂", "bg-rose-soft text-rose-ink"],
  tuning: ["±", "bg-blue-soft text-blue-ink"],
};

// "night shift wants to": approve or skip each idea
export function IdeaList({ ideas, canDecide }: { ideas: Idea[]; canDecide: boolean }) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const waiting = ideas.filter((i) => i.status === "pending").length;
  if (!ideas.length) return null;

  const decide = (id: string, ok: boolean) => {
    setBusy(id);
    start(async () => {
      setError(await decideIdea(id, ok));
      setBusy(null);
    });
  };

  return (
    <section aria-label="Night Shift wants to" className="flex flex-col rounded-[20px] border border-line bg-white px-5 py-4">
      <div className="mb-1.5 flex items-baseline justify-between">
        <h2 className="text-[15px] font-bold">Night Shift wants to</h2>
        <span className="text-xs text-muted">{waiting ? `${waiting} waiting for your OK` : "All caught up"}</span>
      </div>
      {ideas.map((i) => {
        const [mark, tint] = MARK[i.kind] ?? MARK.boost;
        return (
          <div key={i.id} className="flex items-start gap-3.5 border-t border-line-soft py-3.5">
            <span className={`flex size-[38px] shrink-0 items-center justify-center rounded-[11px] text-[13px] font-black ${tint}`}>{mark}</span>
            <span className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="text-sm font-extrabold">{i.title}</span>
              <span className="text-[13px] leading-snug text-ink-soft">{i.why}</span>
              <span className="text-xs text-muted">
                About ${i.cost.toFixed(i.cost < 10 ? 2 : 0)}
                {i.predicted > 0 ? ` · predicted +${i.predicted} visit${i.predicted === 1 ? "" : "s"}` : ""}
                {i.kind === "tuning" ? " a month · changes everyone’s card" : ""}
              </span>
            </span>
            {i.status === "pending" ? (
              canDecide && (
                <span className="flex gap-1.5">
                  <button disabled={pending} onClick={() => decide(i.id, false)} className="h-9 rounded-full border border-[#D5D9D2] px-3 text-xs font-bold hover:border-ink disabled:opacity-40">Skip</button>
                  <button disabled={pending} onClick={() => decide(i.id, true)} className="h-9 rounded-full bg-ink px-3.5 text-xs font-extrabold text-white disabled:opacity-40">{busy === i.id ? "…" : "Approve"}</button>
                </span>
              )
            ) : (
              <span className={`text-xs font-extrabold ${i.status === "applied" ? "text-sage-ink" : "text-muted"}`}>
                {i.status === "applied" ? "Done ✓" : i.status === "skipped" ? "Skipped" : "Expired"}
              </span>
            )}
          </div>
        );
      })}
      {error && <p className="pt-2 text-[13px] font-semibold text-rose-ink">{error}</p>}
    </section>
  );
}
