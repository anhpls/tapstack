"use client";

import { useState } from "react";
import Link from "next/link";
import type { DealResult } from "@/lib/data/analytics";
import { pctChange, signed } from "@/lib/utils/format";
import { say } from "@/lib/domain/units";

type SortKey = "lift" | "newm" | "value";
const SORTS: { key: SortKey; label: string }[] = [
  { key: "lift", label: "Biggest lift" },
  { key: "newm", label: "Most new members" },
  { key: "value", label: "Best value" },
];

const day = (iso: string, tz: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: tz });
const when = (d: DealResult, tz: string, points: boolean) => say(`${day(d.starts_at, tz)}–${day(d.ends_at, tz)} · ${d.multiplier}x stamps`, points);

// deals with nothing to compare against sink to the bottom
const sorters: Record<SortKey, (a: DealResult, b: DealResult) => number> = {
  lift: (a, b) => (b.lift ?? -9) - (a.lift ?? -9),
  newm: (a, b) => b.new_members - a.new_members,
  value: (a, b) => (b.perTen ?? -99) - (a.perTen ?? -99),
};

// one line takeaway for whichever sort is picked
function takeaway(top: DealResult | undefined, key: SortKey, points: boolean) {
  const per = points ? 100 : 10;
  if (!top) return "";
  if (key === "newm") return `${top.name} is your best recruiter: ${top.new_members} new members while it ran.`;
  if (key === "value")
    return top.perTen === null
      ? say(`${top.name} hasn't given out bonus stamps yet.`, points)
      : say(`${top.name} gave the most back: ${(top.perTen * (per / 10)).toFixed(1)} extra visits for every ${per} bonus stamps.`, points);
  return top.lift === null
    ? `${top.name} is too new to compare yet.`
    : `${top.name} brought ${top.extra >= 0 ? `${top.extra} extra` : `${-top.extra} fewer`} visits, ${pctChange(top.lift)} vs normal.`;
}

export function DealBoard({ deals, compact, tz, points = false }: { deals: DealResult[]; compact?: boolean; tz: string; points?: boolean }) {
  // points shops give out hundreds of bonus points, so compare per 100 instead of per 10
  const per = points ? 100 : 10;
  const w = (text: string) => say(text, points);
  const [sort, setSort] = useState<SortKey>("lift");
  const ranked = deals.slice().sort(sorters[sort]);
  const shown = compact ? ranked.slice(0, 3) : ranked;

  return (
    <section id="deals" aria-label="Which deal worked best" className="flex flex-col gap-4 rounded-[18px] border border-line bg-white px-5 py-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-muted">{compact ? "Best deals" : "Deal leaderboard"}</p>
          <h2 className="mt-1 text-base font-bold tracking-tight">Which deal worked best</h2>
          <p className="mt-1 text-sm text-muted">Each deal vs the same days and hours in the 4 weeks before it.</p>
        </div>
        {!compact && deals.length > 1 && (
          <div role="tablist" aria-label="Rank deals by" className="flex rounded-full border border-line bg-paper p-1">
            {SORTS.map((s) => (
              <button
                key={s.key}
                role="tab"
                aria-selected={s.key === sort}
                onClick={() => setSort(s.key)}
                className={`rounded-full px-3.5 py-2 text-[13px] font-bold transition-colors ${s.key === sort ? "bg-ink text-white" : "text-ink-soft hover:text-ink"}`}
              >
                {s.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {deals.length === 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-paper px-4 py-4">
          <p className="text-sm text-ink-soft">Run a deal and this shows exactly how many extra visits it brought.</p>
          <Link href="/business/deals" className="rounded-full bg-ink px-4 py-2.5 text-sm font-bold text-white">Start a deal</Link>
        </div>
      ) : compact ? (
        <ul>
          {shown.map((d, i) => (
            <li key={d.id} className="flex items-center gap-3 border-t border-line-soft py-2.5">
              <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${i === 0 ? "bg-ink text-white" : "bg-[#F1F4F1] text-ink-soft"}`}>{i + 1}</span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold">{d.name} {d.live && <span className="ml-1 rounded-full bg-sage-soft px-2 py-0.5 text-[11px] text-sage-ink">Live</span>}</p>
                <p className="text-xs text-muted">{when(d, tz, points)}</p>
              </div>
              <span className={`text-sm font-bold tabular-nums ${d.lift !== null && d.lift < 0 ? "text-rose-ink" : "text-sage-ink"}`}>
                {d.lift === null ? "Too new" : pctChange(d.lift)}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="text-left text-xs uppercase tracking-wide text-muted">
                <th className="py-2.5 pr-3 font-bold">Deal</th>
                <th className="px-3 py-2.5 font-bold">Lift vs normal</th>
                <th className="px-3 py-2.5 text-right font-bold">Extra visits</th>
                <th className="px-3 py-2.5 text-right font-bold">New members</th>
                <th className="px-3 py-2.5 text-right font-bold">{w("Bonus stamps")}</th>
                <th className="py-2.5 pl-3 text-right font-bold">{w(`Visits per ${per} bonus stamps`)}</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((d, i) => {
                const maxLift = Math.max(...deals.map((x) => x.lift ?? 0), 0.01);
                return (
                  <tr key={d.id} className="border-t border-line-soft">
                    <td className="py-3.5 pr-3">
                      <div className="flex items-center gap-3">
                        <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[13px] font-extrabold ${i === 0 ? "bg-ink text-white" : "bg-[#F1F4F1] text-ink-soft"}`}>{i + 1}</span>
                        <div>
                          <p className="font-bold">{d.name} <span className="text-rose-ink">{d.multiplier}x</span>{d.live && <span className="ml-2 rounded-full bg-sage-soft px-2 py-0.5 text-[11px] text-sage-ink">Live</span>}</p>
                          <p className="text-xs text-muted">{when(d, tz, points)}</p>
                        </div>
                      </div>
                    </td>
                    <td className="w-56 px-3 py-3.5">
                      <div className="flex items-center gap-2.5">
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#EEF1EE]">
                          <div className={`h-full rounded-full transition-[width] ${i === 0 ? "bg-coral" : "bg-[#C9D6CF]"}`} style={{ width: `${Math.max(0, ((d.lift ?? 0) / maxLift) * 100)}%` }} />
                        </div>
                        <span className="w-14 text-right font-bold tabular-nums">{d.lift === null ? "—" : pctChange(d.lift)}</span>
                      </div>
                    </td>
                    <td className="px-3 py-3.5 text-right font-bold tabular-nums">{signed(d.extra)}</td>
                    <td className="px-3 py-3.5 text-right tabular-nums">{d.new_members}</td>
                    <td className="px-3 py-3.5 text-right tabular-nums text-ink-soft">{d.bonus_stamps}</td>
                    <td className="py-3.5 pl-3 text-right font-bold tabular-nums">{d.perTen === null ? "—" : (d.perTen * (per / 10)).toFixed(1)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {deals.length > 0 && (
        <p className="rounded-xl bg-sage-soft px-4 py-3 text-sm font-semibold text-sage-ink">{takeaway(ranked[0], sort, points)}</p>
      )}

      {compact && deals.length > 0 && (
        <Link href="/business/insights#deals" className="self-start rounded-full border border-[#D5D9D2] px-4 py-2.5 text-sm font-bold hover:border-ink">
          Compare all deals
        </Link>
      )}
    </section>
  );
}
