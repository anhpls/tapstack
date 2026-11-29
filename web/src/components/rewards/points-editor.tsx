"use client";

import { useState, useTransition } from "react";
import { Plus, X } from "lucide-react";
import { savePoints, type Level, type PointsValues } from "@/app/business/rewards/actions";
import { ConvertChoice } from "@/components/rewards/convert-choice";

const pct = (x: number) => `${(x * 100).toFixed(1).replace(".0", "")}%`;

// the restaurant version of rewards: points per dollar and a ladder of 2 to 4 rewards
export function PointsEditor({ initial, shopName, color, avgBill, canEdit, switching, stampsNeeded = 10 }: {
  initial: PointsValues;
  shopName: string;
  color: string;
  avgBill: number; // from real receipts when there are some
  canEdit: boolean;
  switching: boolean; // true when the shop is on stamps today
  stampsNeeded?: number; // today's stamp card size, for the conversion example
}) {
  const [convert, setConvert] = useState<"keep" | "reset">("keep");
  const [v, setV] = useState<PointsValues>(initial);
  const [saved, setSaved] = useState(JSON.stringify(initial));
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const dirty = switching || JSON.stringify(v) !== saved;
  const set = (p: Partial<PointsValues>) => setV((x) => ({ ...x, ...p }));
  const setLevel = (i: number, p: Partial<Level>) => set({ levels: v.levels.map((l, k) => (k === i ? { ...l, ...p } : l)) });

  const ladder = [...v.levels].filter((l) => l.points > 0).sort((a, b) => a.points - b.points);
  const top = ladder.at(-1)?.points ?? 100;
  const sample = Math.round(Math.min(top * 0.6, (ladder[0]?.points ?? 50) * 1.25)); // a pretend customer for the preview
  const back = (l: Level) => (l.cost && l.points ? l.cost / (l.points / v.points_per_dollar) : null);
  const worst = Math.max(0, ...ladder.map((l) => back(l) ?? 0));
  const verdict =
    worst > 0.12 ? "One reward gives back more than 12%. Raise its points or pick a cheaper item."
      : worst > 0 && worst < 0.03 ? "Everything gives back under 3%. Customers may not feel it. Try a cheaper first reward."
        : ladder[0] && ladder[0].points / v.points_per_dollar / avgBill > 3 ? "The first reward takes more than 3 bills. Make it cheaper so new customers get hooked."
          : "Healthy. The first reward comes quickly, and the bigger ones keep regulars coming back.";

  const save = () =>
    start(async () => {
      const err = await savePoints({ ...v, convert });
      setError(err);
      if (!err) setSaved(JSON.stringify(v));
    });

  const step = (value: string, dec: () => void, inc: () => void, label: string) => (
    <div className="flex h-11 items-center rounded-xl border border-line">
      <button type="button" aria-label={`Less ${label}`} disabled={!canEdit} onClick={dec} className="h-full w-11 rounded-l-xl text-xl hover:bg-hover">−</button>
      <span className="flex-1 text-center text-lg font-extrabold tabular-nums">{value}</span>
      <button type="button" aria-label={`More ${label}`} disabled={!canEdit} onClick={inc} className="h-full w-11 rounded-r-xl text-xl hover:bg-hover">+</button>
    </div>
  );
  const cell = "w-full rounded-[10px] border border-line px-2.5 py-2 text-sm outline-none focus:border-ink disabled:bg-paper";

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-end gap-2.5">
        {!dirty && <span className="text-[13px] font-semibold text-sage-ink">Saved. Customers see it now.</span>}
        {error && <span className="text-[13px] font-semibold text-rose-ink">{error}</span>}
        {canEdit && (
          <button onClick={save} disabled={pending || !dirty} className="h-10 rounded-full bg-ink px-5 text-[13px] font-bold text-white disabled:opacity-40">
            {pending ? "Saving…" : switching ? "Switch to points" : "Save rewards"}
          </button>
        )}
      </div>

      {switching && (
        <ConvertChoice
          value={convert}
          onChange={setConvert}
          example={`${Math.round(stampsNeeded * 0.6)} of ${stampsNeeded} stamps becomes ${Math.floor(0.6 * (ladder[0]?.points ?? 50))} of ${ladder[0]?.points ?? 50} points.`}
        />
      )}
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <fieldset disabled={!canEdit} className="flex min-w-0 flex-col gap-4">
          <section aria-label="Earning" className="flex flex-col gap-3.5 rounded-2xl border border-line bg-white px-5 py-[18px]">
            <h2 className="text-[15px] font-bold">Earning</h2>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="flex flex-col gap-1.5">
                <span className="text-[13px] font-bold">Points per $1</span>
                {step(String(v.points_per_dollar), () => set({ points_per_dollar: Math.max(1, v.points_per_dollar - 1) }), () => set({ points_per_dollar: Math.min(10, v.points_per_dollar + 1) }), "points")}
                <span className="text-[11px] text-muted">A ${avgBill.toFixed(2)} bill earns {Math.floor(avgBill * v.points_per_dollar)} pts. Cents round down.</span>
              </div>
              <div className="flex flex-col gap-1.5">
                <span className="text-[13px] font-bold">Minimum bill</span>
                {step(`$${v.min_spend}`, () => set({ min_spend: Math.max(0, v.min_spend - 5) }), () => set({ min_spend: Math.min(100, v.min_spend + 5) }), "minimum")}
                <span className="text-[11px] text-muted">Bills under this earn nothing. Stops coffee-only check-ins.</span>
              </div>
              <div className="flex flex-col gap-1.5">
                <span className="text-[13px] font-bold">Points expire</span>
                <div className="flex gap-1.5">
                  {([[null, "Never"], [12, "12 mo"], [6, "6 mo"]] as const).map(([m, label]) => (
                    <button key={label} type="button" onClick={() => set({ points_expire_months: m })} className={`h-11 flex-1 rounded-xl border-[1.5px] text-xs font-bold ${v.points_expire_months === m ? "border-ink bg-paper" : "border-line hover:border-ink"}`}>{label}</button>
                  ))}
                </div>
                <span className="text-[11px] text-muted">After this long with no visits.</span>
              </div>
            </div>
            <p className="rounded-[10px] bg-paper px-3 py-2.5 text-xs text-ink-soft">
              Staff scan the receipt at the Counter and the total is read for them. Each receipt earns once. Deals still work: a 2x weekend doubles the points.
            </p>
          </section>

          <section aria-label="Reward ladder" className="flex flex-col gap-3 rounded-2xl border border-line bg-white px-5 py-[18px]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-[15px] font-bold">Reward ladder</h2>
                <p className="text-xs text-muted">2 to 4 rewards. Customers pick one, or save up for a bigger one.</p>
              </div>
              <button type="button" disabled={v.levels.length >= 4} onClick={() => set({ levels: [...v.levels, { points: top + 100, name: "", cost: null }] })} className="flex items-center gap-1 rounded-full border border-[#D5D9D2] px-3.5 py-2 text-xs font-bold hover:border-ink disabled:opacity-40">
                <Plus className="size-3.5" /> Add reward
              </button>
            </div>
            <div className="hidden grid-cols-[84px_minmax(0,1fr)_96px_130px_80px_32px] gap-2.5 px-1 text-[11px] font-bold text-muted sm:grid">
              <span>Points</span><span>Reward</span><span>Your cost</span><span>Gives back</span><span>Bills to get</span><span />
            </div>
            {v.levels.map((l, i) => {
              const b = back(l);
              const tag = b === null ? null : b > 0.12 ? "Generous" : b < 0.03 ? "Stingy" : "Healthy";
              const bills = l.points / v.points_per_dollar / avgBill;
              return (
                <div key={i} className="grid grid-cols-[84px_minmax(0,1fr)_96px_130px_80px_32px] items-center gap-2.5 border-t border-line-soft px-1 pt-2.5">
                  <input aria-label="Points" inputMode="numeric" value={l.points || ""} onChange={(e) => setLevel(i, { points: Number(e.target.value.replace(/\D/g, "")) })} className={`${cell} font-mono font-bold`} />
                  <input aria-label="Reward" value={l.name} maxLength={60} placeholder="Free appetizer" onChange={(e) => setLevel(i, { name: e.target.value })} className={cell} />
                  <span className={`${cell} flex items-center gap-1`}>
                    <span className="text-muted">$</span>
                    <input aria-label="Your cost" inputMode="decimal" value={l.cost ?? ""} placeholder="4" onChange={(e) => { const n = parseFloat(e.target.value); setLevel(i, { cost: e.target.value === "" ? null : Number.isFinite(n) ? n : l.cost }); }} className="min-w-0 flex-1 outline-none" />
                  </span>
                  <span className="flex items-center gap-1.5">
                    <b className="text-sm">{b === null ? "—" : pct(b)}</b>
                    {tag && <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${tag === "Healthy" ? "bg-sage-soft text-sage-ink" : "bg-sand-soft text-sand-ink"}`}>{tag}</span>}
                  </span>
                  <span className="text-[13px] text-ink-soft">{l.points ? (bills <= 1 ? "1 bill" : `${bills < 2 ? "1–2" : Math.round(bills)} bills`) : "—"}</span>
                  <button type="button" aria-label="Remove reward" disabled={v.levels.length <= 2} onClick={() => set({ levels: v.levels.filter((_, k) => k !== i) })} className="flex size-8 items-center justify-center rounded-lg text-muted hover:bg-hover disabled:opacity-30">
                    <X className="size-4" />
                  </button>
                </div>
              );
            })}
            <p className="text-[11px] text-muted">
              “Gives back” is what the reward costs you ÷ what a customer spent to earn it. Most restaurants land between 3% and 8%. “Bills to get” uses your average bill of ${avgBill.toFixed(2)}.
            </p>
          </section>
        </fieldset>

        <div className="flex flex-col gap-3.5 lg:sticky lg:top-4">
          <section aria-label="In the app" className="flex flex-col gap-2.5 rounded-[18px] bg-ink p-4">
            <span className="text-[11px] font-bold uppercase tracking-[0.8px] text-[#B7C3BE]">In the app</span>
            <div className="flex flex-col gap-3.5 rounded-[18px] p-[18px] text-ink" style={{ background: color }}>
              <div className="flex items-baseline justify-between">
                <span className="text-base font-extrabold">{shopName}</span>
                <span className="text-[26px] font-black tracking-tight">{sample}<span className="text-xs font-bold"> pts</span></span>
              </div>
              <div className="relative h-2.5 rounded-full bg-black/15">
                <span className="absolute inset-y-0 left-0 rounded-full bg-ink" style={{ width: `${Math.min(100, (sample / top) * 100)}%` }} />
                {ladder.map((l) => (
                  <span key={l.points} className="absolute -top-1 size-[18px] -translate-x-1/2 rounded-full border-2 border-ink" style={{ left: `${(l.points / top) * 100}%`, background: sample >= l.points ? "#1E2B2A" : color }} />
                ))}
              </div>
              <span className="text-[13px] font-bold">
                {(() => { const n = ladder.find((l) => l.points > sample); return n ? `${n.points - sample} pts to ${n.name.toLowerCase() || "the next reward"}` : "Everything unlocked"; })()}
              </span>
            </div>
            {ladder.map((l) => (
              <span key={l.points} className={`flex justify-between rounded-xl px-3 py-2 text-[13px] font-bold ${sample >= l.points ? "bg-rose-soft text-rose-ink" : "bg-white/10 text-[#F1ECE2]"}`}>
                <span>{l.name || "Unnamed reward"}</span>
                <span>{sample >= l.points ? "Ready" : `${l.points - sample} to go`}</span>
              </span>
            ))}
          </section>
          <section aria-label="What this costs you" className="flex flex-col gap-2.5 rounded-2xl border border-line bg-white px-[18px] py-4">
            <h2 className="text-sm font-bold">What this costs you</h2>
            {[
              ["Average bill", `$${avgBill.toFixed(2)}`],
              ["Points per average bill", `${Math.floor(avgBill * v.points_per_dollar)} pts`],
              ["Most generous reward gives back", worst ? pct(worst) : "—"],
              ["Cost per $100 spent, worst case", worst ? `$${(worst * 100).toFixed(2)}` : "—"],
            ].map(([k, val]) => (
              <div key={k} className="flex justify-between gap-2.5 text-[13px]"><span className="text-ink-soft">{k}</span><b>{val}</b></div>
            ))}
            <p className="rounded-[10px] bg-sage-soft px-3 py-2.5 text-xs leading-relaxed text-sage-ink">{verdict}</p>
          </section>
        </div>
      </div>
    </div>
  );
}
