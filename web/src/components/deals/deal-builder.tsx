"use client";

import { say } from "@/lib/domain/units";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { X, Tag, Sun, Clock, CloudRain, UserPlus, Undo2, Cake } from "lucide-react";
import { addDeal, updateDeal } from "@/app/business/deals/actions";

export type Draft = {
  name: string;
  multiplier: number;
  mode: "stretch" | "repeat"; // one continuous window, or certain days/hours on repeat
  start: string; // datetime-local or date
  end: string;
  days: number[]; // 1 = mon
  from: string; // hh:mm
  until: string;
  audience: "everyone" | "new" | "drifting" | "birthday";
};

// what the builder needs to guess the impact
export type Forecast = {
  heat: { dow: number; hour: number; n: number }[]; // last 30 days
  liftByMult: Record<number, number>;
  fromHistory: boolean;
  drifting: number; // how many regulars are drifting right now
  birthdays: { members: number; saved: number; upcoming: number }; // counts only, never dates
  points: boolean; // points shop: deals multiply points, and every label says points
  perVisit: number; // stamps or points one visit usually earns
};

const DOWS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const pad = (n: number) => String(n).padStart(2, "0");
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const local = (d: Date) => `${ymd(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
const toIso = (v: string) => (v ? new Date(v).toISOString() : "");

// next given weekday (1 = mon), never today
function next(dow: number, from = new Date()) {
  const d = new Date(from);
  d.setHours(0, 0, 0, 0);
  const js = dow % 7; // js sunday = 0
  d.setDate(d.getDate() + (((js - d.getDay() + 7) % 7) || 7));
  return d;
}
const plusDays = (d: Date, n: number) => {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
};

// the one-click starting points
const TEMPLATES = [
  { key: "weekend", name: "Double Stamp Weekend", sub: "Busy days get busier and new people join.", icon: Sun, tint: "bg-sand-soft text-sand-ink" },
  { key: "quiet", name: "Quiet Hours Boost", sub: "Fill your slowest afternoons when staff are standing around.", icon: Clock, tint: "bg-blue-soft text-blue-ink" },
  { key: "rain", name: "Rainy Day Triple", sub: "Turn it on when the forecast says rain. Gets people in anyway.", icon: CloudRain, tint: "bg-blue-soft text-blue-ink" },
  { key: "second", name: "Second Visit Bonus", sub: "Lots of new members never come back. This goes straight at that.", icon: UserPlus, tint: "bg-sage-soft text-sage-ink" },
  { key: "comeback", name: "Come Back Deal", sub: "For regulars drifting away. They already have stamps saved.", icon: Undo2, tint: "bg-rose-soft text-rose-ink" },
  { key: "birthday", name: "Birthday Week", sub: "Double stamps the week of each member's birthday. Turn it on once, it runs all year.", icon: Cake, tint: "bg-rose-soft text-rose-ink" },
] as const;

export function draftFor(key: string): Draft {
  const now = new Date();
  const base: Draft = { name: "", multiplier: 2, mode: "stretch", start: "", end: "", days: [], from: "", until: "", audience: "everyone" };
  switch (key) {
    case "weekend": {
      const sat = next(6);
      sat.setHours(7, 0);
      const sun = plusDays(sat, 1);
      sun.setHours(18, 0);
      return { ...base, name: "Double Stamp Weekend", start: local(sat), end: local(sun) };
    }
    case "quiet":
      return { ...base, name: "Quiet Hours Boost", mode: "repeat", start: ymd(next(2)), end: ymd(plusDays(next(2), 20)), days: [2, 3], from: "14:00", until: "17:00" };
    case "rain": {
      const s = new Date(now);
      s.setSeconds(0, 0);
      const e = new Date(now);
      e.setHours(23, 59, 0, 0);
      return { ...base, name: "Rainy Day Triple", multiplier: 3, start: local(s), end: local(e) };
    }
    case "second":
      return { ...base, name: "Second Visit Bonus", mode: "repeat", start: ymd(now), end: ymd(plusDays(now, 30)), days: [1, 2, 3, 4, 5, 6, 7], audience: "new" };
    case "comeback":
      return { ...base, name: "Come Back Deal", mode: "repeat", start: ymd(now), end: ymd(plusDays(now, 14)), days: [1, 2, 3, 4, 5, 6, 7], audience: "drifting" };
    case "birthday":
      // always on for a year. each member only gets it during their own birthday week
      return { ...base, name: "Birthday Week", mode: "repeat", start: ymd(now), end: ymd(plusDays(now, 365)), days: [1, 2, 3, 4, 5, 6, 7], audience: "birthday" };
    default: {
      const s = plusDays(now, 1);
      s.setHours(0, 0, 0, 0);
      return { ...base, start: local(s), end: local(plusDays(s, 3)) };
    }
  }
}

// guess extra visits a week from the shop's own busy hours and past deal lifts
function predict(d: Draft, f: Forecast) {
  const days = d.mode === "repeat" ? (d.days.length ? d.days : [1, 2, 3, 4, 5, 6, 7]) : [1, 2, 3, 4, 5, 6, 7];
  const fromH = d.mode === "repeat" && d.from ? Number(d.from.slice(0, 2)) : 0;
  const untilH = d.mode === "repeat" && d.until ? Number(d.until.slice(0, 2)) : 24;
  const inWindow = f.heat.filter((h) => days.includes(h.dow) && h.hour >= fromH && h.hour < untilH).reduce((a, h) => a + h.n, 0);
  let perWeek = inWindow / (30 / 7); // heat covers 30 days
  if (d.mode === "stretch" && d.start && d.end) {
    const span = Math.max(0.04, (new Date(d.end).getTime() - new Date(d.start).getTime()) / 86400000);
    perWeek = (perWeek / 7) * Math.min(span, 7); // a short stretch only covers part of a week
  }
  if (d.audience === "new") perWeek *= 0.15; // only new members qualify
  if (d.audience === "drifting") perWeek = f.drifting * 0.4; // a share of drifting regulars come back
  // about 1 in 52 saved birthdays lands in any given week, and those people tend to show up
  if (d.audience === "birthday") perWeek = Math.max(f.birthdays.upcoming, f.birthdays.saved / 52) * 0.6;
  const lift = f.liftByMult[d.multiplier] ?? 0.12;
  const extra = d.audience === "drifting" || d.audience === "birthday" ? perWeek : perWeek * lift;
  return { extra: Math.max(0, Math.round(extra)), bonus: Math.round((perWeek + extra) * f.perVisit * (d.multiplier - 1)) };
}

// initial = a draft to open with (from "plan a deal" or "run again"), note = why it opened
export function DealBuilder({ forecast, initial, note, editId }: { forecast: Forecast; initial?: Draft; note?: string; editId?: string }) {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft | null>(initial ?? null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  // save, then close the drawer and clean the url (no effects needed)
  const submit = (form: FormData) =>
    startTransition(async () => {
      const r = editId ? await updateDeal(editId, form) : await addDeal({}, form);
      if (r.error) return setError(r.error);
      setError(null);
      setDraft(null);
      router.replace("/business/deals", { scroll: false });
    });

  const close = () => {
    setDraft(null);
    setError(null);
    // clear ?edit= etc so clicking the same edit again counts as a new link
    if (window.location.search) router.replace("/business/deals", { scroll: false });
  };

  const set = (patch: Partial<Draft>) => setDraft((d) => (d ? { ...d, ...patch } : d));
  // points shops get "Double Points Weekend", "2x points" and so on
  const w = (text: string) => say(text, forecast.points);
  const local = (d: Draft): Draft => ({ ...d, name: w(d.name) });
  const p = draft ? predict(draft, forecast) : null;

  // repeating deals run from the start of the first day to the end of the last
  const startsAt = draft ? (draft.mode === "repeat" ? toIso(`${draft.start}T00:00`) : toIso(draft.start)) : "";
  const endsAt = draft ? (draft.mode === "repeat" ? toIso(`${draft.end}T23:59`) : toIso(draft.end)) : "";
  const fmtTime = (t: string) => {
    if (!t) return "";
    const [h, m] = t.split(":").map(Number);
    return `${h % 12 || 12}${m ? `:${pad(m)}` : ""} ${h < 12 ? "AM" : "PM"}`;
  };
  const banner = draft?.audience === "birthday"
    ? w(`Happy birthday! ${draft.multiplier}x stamps all week`)
    : draft
    ? w(`${draft.multiplier}x stamps`) +
      (draft.mode === "repeat"
        ? `${draft.days.length && draft.days.length < 7 ? ` · ${draft.days.map((d) => DOWS[d - 1]).join(" + ")}` : " · every day"}${draft.from ? `, ${fmtTime(draft.from)}–${fmtTime(draft.until)}` : ""}`
        : "")
    : "";

  const field = "rounded-[10px] border border-line px-3 py-2.5 text-sm outline-none focus:border-ink";
  const pill = (on: boolean) => `rounded-[10px] border-[1.5px] text-[13px] font-bold transition-colors ${on ? "border-ink bg-paper" : "border-line bg-white hover:border-ink"}`;

  return (
    <>
      <section aria-label="Start from a template" className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs font-bold uppercase tracking-wider text-muted">Start from a template</p>
          <button onClick={() => setDraft(local(draftFor("")))} type="button" className="flex h-10 items-center gap-2 rounded-full bg-ink px-4 text-[13px] font-bold text-white hover:bg-[#46574F]">
            <Tag className="h-4 w-4" />
            New deal
          </button>
        </div>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-2.5">
          {TEMPLATES.map((t) => {
            const Icon = t.icon;
            const soon = Boolean((t as { soon?: boolean }).soon);
            return (
              <button
                key={t.key}
                disabled={soon}
                onClick={() => setDraft(local(draftFor(t.key)))}
                className="flex flex-col gap-2 rounded-[14px] border border-line bg-white px-4 py-3.5 text-left transition hover:-translate-y-px hover:border-ink disabled:cursor-default disabled:opacity-60 disabled:hover:translate-y-0 disabled:hover:border-line"
              >
                <span className="flex items-center justify-between">
                  <span className={`flex h-8 w-8 items-center justify-center rounded-[9px] ${t.tint}`}>
                    <Icon className="h-4 w-4" strokeWidth={2.2} />
                  </span>
                  {soon && <span className="rounded-full bg-sand-soft px-2 py-0.5 text-[11px] font-bold text-sand-ink">Coming soon</span>}
                  {t.key === "comeback" && forecast.drifting > 0 && (
                    <span className="rounded-full bg-sage-soft px-2 py-0.5 text-[11px] font-bold text-sage-ink">{forecast.drifting} drifting now</span>
                  )}
                </span>
                <span className="text-sm font-bold">{w(t.name)}</span>
                <span className="text-xs leading-relaxed text-muted">{w(t.sub)}</span>
              </button>
            );
          })}
        </div>
      </section>

      {draft && (
        <div className="fixed inset-0 z-30 flex justify-end">
          <button aria-label="Close builder" onClick={close} className="flex-1 cursor-default bg-ink/20" />
          <form action={submit} className="flex w-[480px] max-w-full animate-rise flex-col gap-4 overflow-y-auto border-l border-line bg-white px-6 py-5 shadow-[-18px_0_40px_rgba(30,43,42,0.10)]">
            {/* what actually gets sent */}
            <input type="hidden" name="name" value={draft.name} />
            <input type="hidden" name="multiplier" value={draft.multiplier} />
            <input type="hidden" name="starts_at" value={startsAt} />
            <input type="hidden" name="ends_at" value={endsAt} />
            <input type="hidden" name="days" value={draft.mode === "repeat" ? draft.days.join(",") : ""} />
            <input type="hidden" name="start_time" value={draft.mode === "repeat" ? draft.from : ""} />
            <input type="hidden" name="end_time" value={draft.mode === "repeat" ? draft.until : ""} />
            <input type="hidden" name="audience" value={draft.audience} />

            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">{editId ? `Edit · ${draft.name}` : draft.name || "New deal"}</h2>
              <button type="button" aria-label="Close" onClick={close} className="flex h-9 w-9 items-center justify-center rounded-[10px] hover:bg-hover">
                <X className="h-[18px] w-[18px] text-ink-soft" />
              </button>
            </div>
            {note && <p className="rounded-xl bg-sage-soft px-3.5 py-2.5 text-sm font-semibold text-sage-ink">{note}</p>}

            <label className="flex flex-col gap-1.5">
              <span className="text-[13px] font-bold">Name customers see</span>
              <input value={draft.name} onChange={(e) => set({ name: e.target.value })} maxLength={60} placeholder={w("Double Stamp Weekend")} className={field} />
            </label>

            <div className="flex flex-col gap-1.5">
              <span className="text-[13px] font-bold">What they get</span>
              <div className="flex gap-2">
                {[2, 3, 4].map((m) => (
                  <button key={m} type="button" onClick={() => set({ multiplier: m })} className={`${pill(draft.multiplier === m)} h-10 flex-1`}>
                    {w(`${m}x stamps`)}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-[13px] font-bold">When</span>
              <div className="flex gap-2">
                {(["stretch", "repeat"] as const).map((m) => (
                  <button key={m} type="button" onClick={() => set(m === "repeat" ? { ...draftFor("quiet"), name: draft.name, multiplier: draft.multiplier, audience: draft.audience } : { ...draftFor(""), name: draft.name, multiplier: draft.multiplier, audience: draft.audience })} className={`${pill(draft.mode === m)} h-9 flex-1`}>
                    {m === "stretch" ? "One stretch of time" : "Repeats on certain days"}
                  </button>
                ))}
              </div>

              {draft.mode === "stretch" ? (
                <div className="grid grid-cols-2 gap-2">
                  <label className="flex flex-col gap-1 text-xs text-muted">Starts<input type="datetime-local" value={draft.start} onChange={(e) => set({ start: e.target.value })} required className={field} /></label>
                  <label className="flex flex-col gap-1 text-xs text-muted">Ends<input type="datetime-local" value={draft.end} onChange={(e) => set({ end: e.target.value })} required className={field} /></label>
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap gap-1.5">
                    {DOWS.map((label, i) => {
                      const d = i + 1;
                      const on = draft.days.includes(d);
                      return (
                        <button
                          key={label}
                          type="button"
                          aria-pressed={on}
                          onClick={() => set({ days: on ? draft.days.filter((x) => x !== d) : [...draft.days, d].sort() })}
                          className={`h-9 w-[46px] rounded-[10px] border-[1.5px] text-xs font-bold ${on ? "border-ink bg-ink text-white" : "border-line bg-white hover:border-ink"}`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="flex flex-col gap-1 text-xs text-muted">From (optional)<input type="time" value={draft.from} onChange={(e) => set({ from: e.target.value })} className={field} /></label>
                    <label className="flex flex-col gap-1 text-xs text-muted">Until<input type="time" value={draft.until} onChange={(e) => set({ until: e.target.value })} className={field} /></label>
                    <label className="flex flex-col gap-1 text-xs text-muted">First day<input type="date" value={draft.start} onChange={(e) => set({ start: e.target.value })} required className={field} /></label>
                    <label className="flex flex-col gap-1 text-xs text-muted">Last day<input type="date" value={draft.end} onChange={(e) => set({ end: e.target.value })} required className={field} /></label>
                  </div>
                  <span className="text-xs text-muted">Leave the hours empty to run all day on those days.</span>
                </>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="text-[13px] font-bold">Who it’s for</span>
              <div className="flex flex-wrap gap-1.5">
                {([["everyone", "Everyone"], ["new", "New members (first 14 days)"], ["drifting", "Drifting regulars"], ["birthday", "Birthday this week"]] as const).map(([k, label]) => (
                  <button key={k} type="button" onClick={() => set({ audience: k })} className={`${pill(draft.audience === k)} rounded-full px-3 py-2 text-xs`}>
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* how it shows up on their card */}
            <div className="flex flex-col gap-1.5">
              <span className="text-[13px] font-bold">How it looks in the app</span>
              <div className="flex flex-col gap-2 rounded-[18px] bg-ink p-3.5">
                <span className="flex items-center gap-2.5 rounded-xl bg-rose-soft px-3 py-2.5 text-[13px] font-bold text-rose-ink">
                  <Tag className="h-4 w-4" />
                  {draft.name || "Your deal"} · {banner}
                </span>
                <span className="text-center text-[11px] text-[#B7C3BE]">
                  {draft.audience === "everyone" ? "Shows on every member's card" : draft.audience === "new" ? "Only new members see it" : draft.audience === "drifting" ? "Only drifting regulars see it" : "Only shows on a member's card during their birthday week"}
                </span>
              </div>
            </div>

            {draft.audience === "birthday" && (
              <div className="flex flex-col gap-1 rounded-[14px] bg-paper px-4 py-3.5">
                <span className="text-xs font-bold text-muted">Who it reaches</span>
                <span className="text-[15px] font-extrabold">
                  {forecast.birthdays.saved} of {forecast.birthdays.members} members have a birthday saved
                </span>
                <span className="text-xs text-muted">
                  {forecast.birthdays.upcoming} birthday week{forecast.birthdays.upcoming === 1 ? "" : "s"} start in the next 7 days. Customers add theirs in the app or after scanning your QR. You never see the dates.
                </span>
              </div>
            )}

            {p && (
              <div className="flex flex-col gap-1 rounded-[14px] bg-sage-soft px-4 py-3.5 text-sage-ink">
                <span className="text-xs font-bold">{forecast.fromHistory ? "Predicted from your past deals" : "Rough estimate until you've run a few deals"}</span>
                <span className="text-lg font-extrabold">+{p.extra} visits {draft.mode === "repeat" ? "a week" : "while it runs"}</span>
                <span className="text-xs">{w(`About ${p.bonus} bonus stamps given out.${draft.multiplier > 2 ? " 2x usually returns more per bonus stamp." : ""}`)}</span>
              </div>
            )}

            {error && <p className="text-[13px] font-semibold text-rose-ink">{error}</p>}
            <button disabled={pending} className="h-11 rounded-full bg-ink text-sm font-bold text-white disabled:opacity-50">
              {pending ? "Saving…" : editId ? "Save changes" : "Schedule deal"}
            </button>
          </form>
        </div>
      )}
    </>
  );
}
