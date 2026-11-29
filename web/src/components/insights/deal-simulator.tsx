"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { say } from "@/lib/domain/units";
import { OFFER_KINDS, describeOffer, type OfferKind } from "@/lib/domain/offers";

export type SimInputs = {
  baseline: { quiet: number; weekend: number; all: number }; // normal visits per day in each slot
  liftByMult: Record<number, number>; // 2 -> 0.15 means 2x deals usually add 15%
  fromHistory: boolean; // true when the lifts came from this shop's own past deals
  thin: boolean; // too little history to say much yet
  newPerExtra: number; // new members per extra visit
  stampsPerVisit: number; // for points shops: points one visit usually earns
  points?: boolean;
  avgBill: number; // what a visit usually spends, for % and $ off
  drifting: number; // regulars drifting right now
  birthdaysSaved: number; // members with a birthday saved
  members: number;
};

// yyyy-mm-ddThh:mm in the browser's local time, the format datetime-local inputs want
const toLocalInput = (d: Date) => {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};

// turn the plan into real start and end times, starting from the next matching day
function planWindow(slot: Slot, days: number) {
  const start = new Date();
  start.setSeconds(0, 0);
  const daysUntil = (dow: number) => ((dow - start.getDay() + 7) % 7) || 7; // next one, never today
  if (slot === "quiet") {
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
type Slot = (typeof SLOTS)[number]["key"];

const AUDIENCES = [
  { key: "everyone", label: "Everyone" },
  { key: "new", label: "New members" },
  { key: "drifting", label: "Drifting regulars" },
  { key: "birthday", label: "Birthday week" },
] as const;
type Audience = (typeof AUDIENCES)[number]["key"];

// careful guesses for how much each kind of offer lifts visits, before a shop has its own history
function offerLift(kind: OfferKind, value: number, avgBill: number) {
  if (kind === "bogo") return 0.16;
  if (kind === "percent") return Math.min(0.3, value * 0.006); // 20% off ~ 12%
  if (kind === "amount") return Math.min(0.28, (value / Math.max(avgBill, 1)) * 0.6);
  if (kind === "addon") return 0.08;
  return 0.12; // special price
}

export function DealSimulator({ inputs }: { inputs: SimInputs }) {
  const router = useRouter();
  const w = (text: string) => say(text, !!inputs.points);
  const [type, setType] = useState<"boost" | "offer">("boost");
  const [mult, setMult] = useState(2);
  const [kind, setKind] = useState<OfferKind>("bogo");
  const [value, setValue] = useState(20); // % off, $ off, or special price
  const [costPer, setCostPer] = useState(1.5); // what one use costs the shop (bogo, add-on, special price)
  const [slot, setSlot] = useState<Slot>("quiet");
  const [audience, setAudience] = useState<Audience>("everyone");
  const [days, setDays] = useState(3);

  // normal visits in the window, then how many of those this audience is
  const perDay = inputs.baseline[slot];
  const fatigue = Math.pow(0.97, Math.max(0, days - 3)); // long deals stop feeling special
  const share = audience === "everyone" ? 1 : audience === "new" ? 0.15 : 0;
  let normal = perDay * days * share;
  // drifting and birthday reach a known group of people, not a share of visits
  if (audience === "drifting") normal = inputs.drifting * 0.4 * Math.min(1, days / 7);
  if (audience === "birthday") normal = Math.max(1, (inputs.birthdaysSaved / 52) * (days / 7)) * 0.6;

  const lift = (type === "boost" ? inputs.liftByMult[mult] ?? 0.12 : offerLift(kind, value, inputs.avgBill)) * fatigue;
  // targeted groups: the deal is the reason they come, so count those visits as extra
  const extra = audience === "drifting" || audience === "birthday" ? normal : normal * lift;
  const newM = audience === "everyone" ? extra * inputs.newPerExtra : audience === "new" ? extra * 0.5 : 0;

  // what it costs: bonus stamps/points for a boost, real dollars for an offer
  const bonus = Math.round((normal + extra) * inputs.stampsPerVisit * (mult - 1));
  const uses = (normal + extra) * 0.45; // not everyone in the window uses the offer
  const perUse =
    kind === "percent" ? (inputs.avgBill * value) / 100 : kind === "amount" ? value : costPer;
  const dollars = uses * perUse;

  const per = inputs.points ? 100 : 10;
  const score = type === "boost" ? (bonus > 0 ? (extra / bonus) * per : 0) : dollars > 0 ? (extra / dollars) * 10 : 0;
  const verdict = type === "boost" ? (score >= 3.5 ? "good" : score >= 2 ? "ok" : "bad") : score >= 1.5 ? "good" : score >= 0.7 ? "ok" : "bad";

  const r = (n: number) => (n > 0 && n < 1 ? "<1" : String(Math.round(n)));
  const offerName = describeOffer({ kind, item: null, value: kind === "bogo" || kind === "addon" ? null : value, min_spend: null, free_item: "add-on" });

  const pill = (on: boolean) =>
    `h-10 rounded-xl border px-3.5 text-sm font-bold transition-colors ${on ? "border-white bg-white text-ink" : "border-[#5E726D] text-white hover:border-white"}`;
  const label = "text-[13px] font-bold text-[#C9D6CF]";

  return (
    <section id="plan" aria-label="Plan a deal" className="flex flex-wrap gap-7 rounded-[18px] bg-deep px-5 py-4 text-white">
      <div className="flex min-w-[320px] flex-1 flex-col gap-5">
        <div>
          <p className="text-[13px] font-bold uppercase tracking-wider text-[#B7C3BE]">What if</p>
          <h2 className="mt-1 text-lg font-bold tracking-tight">Plan a deal before you run it</h2>
          <p className="mt-1 text-sm text-[#B7C3BE]">
            {inputs.thin
              ? "Built from your real visits. There isn’t much history yet, so the numbers stay small until you’ve had a few busy weeks."
              : inputs.fromHistory
                ? "Estimated from how your past deals and normal weeks went."
                : "Estimated from your normal weeks and typical shops, until you've run a few deals of your own."}
          </p>
        </div>

        <div className="flex flex-col gap-2">
          <p className={label}>Kind of deal</p>
          <div role="tablist" aria-label="Kind of deal" className="flex gap-2">
            <button role="tab" aria-selected={type === "boost"} onClick={() => setType("boost")} className={pill(type === "boost")}>{w("Boost: more stamps")}</button>
            <button role="tab" aria-selected={type === "offer"} onClick={() => setType("offer")} className={pill(type === "offer")}>Offer: a discount</button>
          </div>
        </div>

        {type === "boost" ? (
          <div className="flex flex-col gap-2">
            <p className={label}>{w("Stamps per purchase")}</p>
            <div role="tablist" aria-label="Multiplier" className="flex gap-2">
              {[2, 3, 4].map((m) => (
                <button key={m} role="tab" aria-selected={m === mult} onClick={() => setMult(m)} className={`${pill(m === mult)} min-w-16`}>{m}x</button>
              ))}
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <p className={label}>Offer</p>
            <div className="flex flex-wrap gap-2">
              {OFFER_KINDS.map((k) => (
                <button key={k.key} onClick={() => { setKind(k.key); setValue(k.key === "percent" ? 20 : k.key === "amount" ? 5 : 3); }} className={pill(kind === k.key)}>{k.name}</button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-3 text-sm">
              {(kind === "percent" || kind === "amount" || kind === "price") && (
                <label className="flex items-center gap-2 text-[#C9D6CF]">
                  {kind === "percent" ? "Percent off" : kind === "amount" ? "Dollars off" : "Special price"}
                  <input inputMode="decimal" value={value} onChange={(e) => setValue(Number(e.target.value.replace(/[^\d.]/g, "")) || 0)} className="h-9 w-20 rounded-lg bg-white/10 px-2.5 font-bold text-white outline-none focus:ring-2 focus:ring-white" />
                </label>
              )}
              {(kind === "bogo" || kind === "addon" || kind === "price") && (
                <label className="flex items-center gap-2 text-[#C9D6CF]">
                  Each use costs you $
                  <input inputMode="decimal" value={costPer} onChange={(e) => setCostPer(Number(e.target.value.replace(/[^\d.]/g, "")) || 0)} className="h-9 w-20 rounded-lg bg-white/10 px-2.5 font-bold text-white outline-none focus:ring-2 focus:ring-white" />
                </label>
              )}
            </div>
          </div>
        )}

        <div className="flex flex-col gap-2">
          <p className={label}>When</p>
          <div role="tablist" aria-label="When" className="flex flex-wrap gap-2">
            {SLOTS.map((s) => (
              <button key={s.key} role="tab" aria-selected={s.key === slot} onClick={() => setSlot(s.key)} className={pill(s.key === slot)}>{s.label}</button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <p className={label}>Who it’s for</p>
          <div className="flex flex-wrap gap-2">
            {AUDIENCES.map((a) => (
              <button key={a.key} onClick={() => setAudience(a.key)} className={pill(a.key === audience)}>
                {a.label}
                {a.key === "drifting" && inputs.drifting > 0 ? ` (${inputs.drifting})` : ""}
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
        <Tile label="Extra visits" value={`+${r(extra)}`} note={extra >= 4 ? `likely ${Math.round(extra * 0.75)} to ${Math.round(extra * 1.25)}` : "small, it's a short or narrow deal"} />
        <Tile label="New members" value={`+${r(newM)}`} note={audience === "drifting" || audience === "birthday" ? "goes to people you already have" : "first time visitors"} />
        {type === "boost" ? (
          <Tile label={w("Bonus stamps given")} value={String(bonus)} note={inputs.points ? "on top of what they’d earn anyway" : `about ${Math.round(bonus / 10)} free rewards over time`} />
        ) : (
          <Tile label="What it costs you" value={`$${Math.round(dollars)}`} note={`about ${r(uses)} uses at $${perUse.toFixed(2)} each`} />
        )}
        <div className={`flex flex-col gap-1 rounded-[14px] px-4 py-3 ${verdict === "good" ? "bg-sage-soft text-sage-ink" : verdict === "ok" ? "bg-sand-soft text-sand-ink" : "bg-rose-soft text-rose-ink"}`}>
          <span className="text-[13px] font-semibold">Verdict</span>
          <span className="text-xl font-extrabold tracking-tight">{verdict === "good" ? "Worth it" : verdict === "ok" ? "Okay" : "Costs more than it brings"}</span>
          <span className="text-xs">
            {type === "boost" ? w(`${score.toFixed(1)} extra visits per ${per} bonus stamps`) : `${score.toFixed(1)} extra visits per $10 it costs`}
            {verdict !== "good" && (type === "boost" ? (mult > 2 ? ". Try 2x." : slot !== "quiet" ? ". Try quiet hours." : ".") : kind === "percent" && value > 20 ? ". Try a smaller %." : ".")}
          </span>
        </div>
        <button
          onClick={() => {
            const { start, end } = planWindow(slot, days);
            const when = SLOTS.find((s) => s.key === slot)!.label.split(" (")[0];
            // carry the plan over so the deals page opens it filled in
            const p =
              type === "boost"
                ? new URLSearchParams({ from: "plan", name: w(`${mult}x stamps · ${when}`), mult: String(mult), start: toLocalInput(start), end: toLocalInput(end), audience })
                : new URLSearchParams({ from: "plan", type: "offer", kind, value: String(value), cost: String(costPer), name: offerName, start: toLocalInput(start).slice(0, 10), end: toLocalInput(end).slice(0, 10), audience, ...(slot === "quiet" ? { days: "2,3", fromT: "14:00", untilT: "17:00" } : slot === "weekend" ? { days: "6,7" } : {}) });
            router.push(`/business/deals?${p}`);
          }}
          className="justify-self-start rounded-full bg-white px-[18px] py-3 text-sm font-bold text-ink sm:col-span-2"
        >
          Set up this {type === "boost" ? "deal" : "offer"}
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
