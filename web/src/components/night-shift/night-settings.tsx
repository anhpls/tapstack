"use client";

import { useState, useTransition } from "react";
import { Moon } from "lucide-react";
import { runNightShift, saveNightShift } from "@/app/business/night-shift/actions";
import type { NightSettings } from "@/lib/data/night-shift";

// on/off, suggest vs run it for me, weekly budget, and what it's allowed to touch
export function NightSettingsForm({ initial, canEdit, spentWeek }: { initial: NightSettings; canEdit: boolean; spentWeek: number }) {
  const [s, setS] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [ran, setRan] = useState(false);
  const [pending, start] = useTransition();
  const [running, startRun] = useTransition();

  // every change saves right away
  const save = (p: Partial<NightSettings>) => {
    const next = { ...s, ...p };
    setS(next);
    start(async () => setError(await saveNightShift(next)));
  };
  const runNow = () =>
    startRun(async () => {
      const err = await runNightShift();
      setError(err);
      setRan(!err);
    });

  const sw = (on: boolean, onClick: () => void, label: string, big = false) => (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={!canEdit}
      onClick={onClick}
      className={`flex shrink-0 rounded-full p-[3px] transition-colors ${on ? "bg-sage-ink" : "bg-[#D5D9D2]"} ${big ? "h-[30px] w-[52px]" : "h-6 w-10"}`}
    >
      <span className={`rounded-full bg-white shadow transition-transform ${big ? "size-6" : "size-[18px]"} ${on ? (big ? "translate-x-[22px]" : "translate-x-4") : ""}`} />
    </button>
  );
  const moves: { key: keyof NightSettings; name: string; sub: string }[] = [
    { key: "allow_boosts", name: "Boosts on slow hours", sub: "2x when it’s usually quiet" },
    { key: "allow_offers", name: "Offers for drifting regulars", sub: "15% off, with 1 in 10 held back to measure it" },
    { key: "allow_birthday", name: "Birthday Week", sub: "Turns it on when birthdays are coming up" },
    { key: "allow_tuning", name: "Tune your reward", sub: "Suggests changing stamps needed. Always asks first." },
  ];

  return (
    <div className="flex flex-col gap-4">
      <section className="flex flex-col gap-3.5 rounded-[20px] border border-line bg-white px-5 py-[18px]">
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-xl bg-[#141A19]"><Moon className="size-5 text-[#E9C9B4]" /></span>
          <span className="flex flex-1 flex-col">
            <span className="text-base font-extrabold">Night Shift</span>
            <span className="text-xs text-muted">{!s.enabled ? "Off. Your shop runs exactly as you set it." : s.mode === "auto" ? "On shift: runs things within your budget" : "Suggesting: drafts ideas for your OK"}</span>
          </span>
          {sw(s.enabled, () => save({ enabled: !s.enabled }), "Night Shift on", true)}
        </div>
        <div className="grid grid-cols-2 gap-2">
          {([["suggest", "Suggest, I approve", "It drafts everything. Nothing runs until you tap Approve."], ["auto", "Run it for me", "It schedules on its own within your budget, then tells you in Shift notes."]] as const).map(([k, name, sub]) => (
            <button key={k} type="button" disabled={!canEdit} onClick={() => save({ mode: k })} className={`flex flex-col gap-1 rounded-[14px] border-2 p-3 text-left ${s.mode === k ? "border-ink bg-paper" : "border-line hover:border-ink"}`}>
              <span className="text-[13px] font-extrabold">{name}</span>
              <span className="text-[11px] leading-snug text-muted">{sub}</span>
            </button>
          ))}
        </div>
        <div className="flex items-center justify-between gap-3 rounded-xl bg-paper px-3.5 py-2.5">
          <span className="text-xs text-ink-soft">It runs every night at about 11 PM. Want to see it now?</span>
          <button type="button" disabled={!canEdit || running} onClick={runNow} className="h-9 shrink-0 rounded-full bg-ink px-4 text-xs font-bold text-white disabled:opacity-50">{running ? "Working…" : ran ? "Run again" : "Run it now"}</button>
        </div>
      </section>

      <section className="flex flex-col gap-2.5 rounded-[20px] border border-line bg-white px-5 py-[18px]">
        <div className="flex items-baseline justify-between"><span className="text-sm font-extrabold">Weekly budget</span><span className="text-xl font-black">${s.weekly_budget}</span></div>
        <div className="flex gap-1.5">
          {[20, 40, 80, 150].map((v) => (
            <button key={v} type="button" disabled={!canEdit} onClick={() => save({ weekly_budget: v })} className={`h-9 flex-1 rounded-[10px] border-[1.5px] text-xs font-bold ${s.weekly_budget === v ? "border-ink bg-paper" : "border-line hover:border-ink"}`}>${v}</button>
          ))}
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-[#EEEDE8]"><span className="block h-full rounded-full bg-sage-ink" style={{ width: `${Math.min(100, (spentWeek / Math.max(s.weekly_budget, 1)) * 100)}%` }} /></div>
        <span className="text-xs text-muted">${spentWeek.toFixed(2)} used this week. Bonus stamps count at what they cost you to give out. It never goes over.</span>
      </section>

      <section className="flex flex-col rounded-[20px] border border-line bg-white px-5 py-[18px]">
        <span className="mb-1.5 text-sm font-extrabold">What it’s allowed to do</span>
        {moves.map((m) => (
          <div key={m.key} className="flex items-center gap-3 border-t border-line-soft py-2.5">
            <span className="flex flex-1 flex-col"><span className="text-[13px] font-bold">{m.name}</span><span className="text-[11px] text-muted">{m.sub}</span></span>
            {sw(Boolean(s[m.key]), () => save({ [m.key]: !s[m.key] } as Partial<NightSettings>), m.name)}
          </div>
        ))}
        <div className="flex items-center gap-3 border-t border-line-soft py-2.5 opacity-60">
          <span className="flex flex-1 flex-col"><span className="text-[13px] font-bold">Nudge drifting regulars</span><span className="text-[11px] text-muted">A push notification with their offer</span></span>
          <span className="rounded-full bg-sand-soft px-2 py-0.5 text-[10px] font-extrabold text-sand-ink">Needs push, soon</span>
        </div>
      </section>
      {(error || pending) && <p className={`text-xs font-semibold ${error ? "text-rose-ink" : "text-muted"}`}>{error ?? "Saving…"}</p>}
    </div>
  );
}
