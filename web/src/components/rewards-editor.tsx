"use client";

import { useActionState, useState } from "react";
import { saveProgram, type ProgramState } from "@/app/business/rewards/actions";

export type ProgramValues = {
  reward: string;
  stamps_needed: number;
  max_stamps_per_visit: number;
  cooldown_minutes: number;
  reward_cost: number | null;
  spend_per_visit: number | null;
};

// what the shop's real customers do, so the math isn't made up
export type ShopRhythm = {
  regularGap: number; // days between visits for regulars
  casualGap: number; // days between visits for everyone else who came back
  stampsPerVisit: number;
  visitsPerMonth: number;
  redeemShare: number; // share of full cards that actually get redeemed
};

const dollars = (n: number) => `$${n.toFixed(2)}`;
const pct = (x: number) => `${(x * 100).toFixed(1)}%`;

// light or dark card color? decides the ink on top
const isDark = (hex: string) => {
  const n = parseInt(hex.replace("#", ""), 16);
  return 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) < 140;
};

export function RewardsEditor({ program, shopName, color, rhythm, canEdit }: { program: ProgramValues; shopName: string; color: string; rhythm: ShopRhythm; canEdit: boolean }) {
  const [state, action, saving] = useActionState<ProgramState, FormData>(saveProgram, {});
  const [reward, setReward] = useState(program.reward);
  const [needed, setNeeded] = useState(program.stamps_needed);
  const [perVisit, setPerVisit] = useState(program.max_stamps_per_visit);
  const [cooldown, setCooldown] = useState(program.cooldown_minutes);
  const [cost, setCost] = useState(program.reward_cost?.toFixed(2) ?? "");
  const [spend, setSpend] = useState(program.spend_per_visit?.toFixed(2) ?? "");
  const [preview, setPreview] = useState(Math.min(7, program.stamps_needed));

  const costN = parseFloat(cost.replace(/[$,]/g, ""));
  const spendN = parseFloat(spend.replace(/[$,]/g, ""));
  const hasMoney = costN > 0 && spendN > 0;
  // days until a reward = stamps needed / stamps per visit * days between visits
  const daysFor = (gap: number, k: number) => Math.round((k / rhythm.stampsPerVisit) * gap);
  const giveBack = (k: number) => costN / (k * rhythm.stampsPerVisit * spendN); // reward cost / what they spent earning it
  const verdict = (k: number) =>
    hasMoney && giveBack(k) > 0.06 ? { tag: "Generous", tone: "text-rose-ink" } : daysFor(rhythm.casualGap, k) > 120 ? { tag: "Feels far away", tone: "text-sand-ink" } : { tag: "Sweet spot", tone: "text-sage-ink" };

  const shown = Math.min(preview, needed);
  const dark = isDark(color);
  const ink = dark ? "#fff" : "#1E2B2A";
  const dirty =
    reward !== program.reward || needed !== program.stamps_needed || perVisit !== program.max_stamps_per_visit || cooldown !== program.cooldown_minutes ||
    cost !== (program.reward_cost?.toFixed(2) ?? "") || spend !== (program.spend_per_visit?.toFixed(2) ?? "");

  const stepper = (value: string, dec: () => void, inc: () => void, label: string) => (
    <div className="flex items-center rounded-full border border-line">
      <button type="button" aria-label={`Less ${label}`} onClick={dec} disabled={!canEdit} className="h-[34px] w-9 rounded-full text-base font-bold hover:bg-hover disabled:opacity-40">−</button>
      <span className="min-w-[54px] text-center text-[13px] font-bold tabular-nums">{value}</span>
      <button type="button" aria-label={`More ${label}`} onClick={inc} disabled={!canEdit} className="h-[34px] w-9 rounded-full text-base font-bold hover:bg-hover disabled:opacity-40">+</button>
    </div>
  );

  return (
    <form action={action} className="flex flex-col gap-4">
      {/* what actually gets sent */}
      <input type="hidden" name="reward" value={reward} />
      <input type="hidden" name="stamps_needed" value={needed} />
      <input type="hidden" name="max_stamps_per_visit" value={perVisit} />
      <input type="hidden" name="cooldown_minutes" value={cooldown} />
      <input type="hidden" name="reward_cost" value={cost} />
      <input type="hidden" name="spend_per_visit" value={spend} />

      <div className="flex flex-wrap items-center justify-end gap-2.5">
        {state.saved && !dirty && <span className="text-[13px] font-semibold text-sage-ink">Saved. Customers see it now.</span>}
        {state.error && <span className="text-[13px] font-semibold text-rose-ink">{state.error}</span>}
        {canEdit ? (
          <button disabled={saving || !dirty} className="h-10 rounded-full bg-ink px-5 text-[13px] font-bold text-white disabled:opacity-40">
            {saving ? "Saving…" : "Save card"}
          </button>
        ) : (
          <span className="text-[13px] text-muted">Only owners and managers can change the card.</span>
        )}
      </div>

      <div className="flex flex-wrap items-start gap-4">
        <section aria-label="Card settings" className="flex min-w-[320px] flex-[3_1_520px] flex-col gap-5 rounded-2xl border border-line bg-white px-5 py-5">
          <fieldset disabled={!canEdit} className="flex flex-col gap-5">
            <div className="flex flex-col gap-2">
              <p className="text-xs font-bold uppercase tracking-wider text-muted">How it works</p>
              <div className="flex flex-wrap gap-2">
                <div className="flex flex-[1_1_200px] flex-col gap-0.5 rounded-xl border-[1.5px] border-ink bg-paper px-3.5 py-3">
                  <span className="text-sm font-bold">Stamp card</span>
                  <span className="text-xs text-muted">A stamp per visit. Great for coffee, boba and bakeries.</span>
                </div>
                <div className="flex flex-[1_1_200px] flex-col gap-0.5 rounded-xl border-[1.5px] border-dashed border-line px-3.5 py-3 opacity-70">
                  <span className="text-sm font-bold">Points and a reward ladder</span>
                  <span className="text-xs text-muted">Points per dollar, for restaurants. Coming soon.</span>
                </div>
              </div>
            </div>

            <label className="flex flex-col gap-1.5">
              <span className="text-[13px] font-bold">Reward</span>
              <input value={reward} onChange={(e) => setReward(e.target.value)} maxLength={80} className="rounded-[10px] border border-line px-3 py-2.5 text-sm outline-none focus:border-ink" />
            </label>

            <label className="flex flex-col gap-2">
              <span className="flex justify-between text-[13px] font-bold">
                <span>Stamps to earn it</span>
                <span className="tabular-nums">{needed}</span>
              </span>
              <input type="range" min={4} max={16} value={needed} onChange={(e) => setNeeded(Number(e.target.value))} className="w-full accent-ink" />
              <span className="text-xs text-muted">Most coffee and boba shops land between 8 and 12.</span>
            </label>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1.5">
                <span className="text-[13px] font-bold">Your cost to make the free item</span>
                <span className="flex items-center gap-1.5 rounded-[10px] border border-line px-3 focus-within:border-ink">
                  <span className="text-muted">$</span>
                  <input value={cost} onChange={(e) => setCost(e.target.value)} inputMode="decimal" placeholder="1.80" className="min-w-0 flex-1 py-2.5 text-sm outline-none" />
                </span>
                <span className="text-[11px] text-muted">Ingredients and cup, not the menu price. A $6 latte usually costs a shop about $1.50 to $2 to make.</span>
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-[13px] font-bold">What a customer spends per visit</span>
                <span className="flex items-center gap-1.5 rounded-[10px] border border-line px-3 focus-within:border-ink">
                  <span className="text-muted">$</span>
                  <input value={spend} onChange={(e) => setSpend(e.target.value)} inputMode="decimal" placeholder="6.50" className="min-w-0 flex-1 py-2.5 text-sm outline-none" />
                </span>
                <span className="text-[11px] text-muted">The typical receipt total, like one drink, or a drink and a pastry. Your register’s “average ticket” report has it, or a rough guess works.</span>
              </label>
            </div>

            <div className="flex flex-col gap-3 border-t border-line-soft pt-4">
              <p className="text-xs font-bold uppercase tracking-wider text-muted">Rules</p>
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold">Most stamps per visit</p>
                  <p className="text-xs text-muted">Stops one big group order from filling a card at once</p>
                </div>
                {stepper(String(perVisit), () => setPerVisit(Math.max(1, perVisit - 1)), () => setPerVisit(Math.min(20, perVisit + 1)), "stamps per visit")}
              </div>
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold">Wait between stamps</p>
                  <p className="text-xs text-muted">Blocks double taps and repeat scans on the same card</p>
                </div>
                {stepper(cooldown === 0 ? "None" : `${cooldown} min`, () => setCooldown(Math.max(0, cooldown - 1)), () => setCooldown(Math.min(30, cooldown + 1)), "minutes")}
              </div>
            </div>
          </fieldset>
        </section>

        {/* exactly what customers see, updating as you type */}
        <section aria-label="Preview" className="sticky top-4 flex min-w-[280px] flex-[2_1_320px] flex-col gap-3">
          <p className="text-xs font-bold uppercase tracking-wider text-muted">What customers see</p>
          <div className="flex flex-col gap-3 rounded-[28px] bg-ink p-[18px]">
            <div className="flex min-h-[170px] flex-col justify-between gap-4 rounded-[18px] px-5 py-[18px]" style={{ background: color, color: ink }}>
              <div className="flex justify-between text-[17px] font-bold">
                <span>{shopName}</span>
                <span className="tabular-nums">{shown}/{needed}</span>
              </div>
              <div className="flex flex-wrap gap-[7px]">
                {Array.from({ length: needed }, (_, i) => (
                  <span key={i} className="h-5 w-5 rounded-full transition-colors" style={{ background: i < shown ? ink : dark ? "rgba(255,255,255,.25)" : "rgba(30,43,42,.15)" }} />
                ))}
              </div>
              <div className="flex items-center justify-between text-[13px] font-semibold">
                <span className="truncate">{reward || "Your reward"}</span>
                <span className="font-mono text-xs opacity-70">TS-1000231</span>
              </div>
            </div>
            <p className="text-center text-xs text-[#B7C3BE]">
              {shown >= needed ? "Reward ready. Tap to redeem at the counter." : `${needed - shown} more stamp${needed - shown === 1 ? "" : "s"} to go`}
            </p>
          </div>
          <label className="flex flex-col gap-1.5 text-xs text-muted">
            Preview a card with
            <input type="range" min={0} max={needed} value={shown} onChange={(e) => setPreview(Number(e.target.value))} className="w-full accent-ink" />
          </label>
        </section>
      </div>

      {/* the money side */}
      <section aria-label="What your card costs" className="flex flex-col gap-4 rounded-2xl border border-line bg-white px-5 py-5">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-muted">The math</p>
          <h2 className="mt-1 text-base font-bold">
            {hasMoney ? `Your card gives back ${pct(giveBack(needed))} of what loyal customers spend` : "Add your cost and spend per visit above to see what the card costs you"}
          </h2>
          {hasMoney && (
            <p className="mt-1 text-[13px] text-muted">
              {giveBack(needed) > 0.06
                ? "That’s generous. Customers will love it, but you could ask for a couple more stamps."
                : daysFor(rhythm.casualGap, needed) > 120
                  ? "Casual customers may never get there. Fewer stamps keeps them motivated."
                  : "A healthy range: rewarding enough to matter, cheap enough to run forever."}
            </p>
          )}
        </div>

        <div className="grid grid-cols-[repeat(auto-fit,minmax(190px,1fr))] gap-2.5">
          {[
            { label: "Cost per visit", value: hasMoney ? dollars(costN / needed) : "—", note: "what each stamp really costs you" },
            { label: "Regulars earn it in", value: `${daysFor(rhythm.regularGap, needed)} days`, note: `they come back every ~${Math.round(rhythm.regularGap)} days` },
            { label: "Casual customers", value: `${daysFor(rhythm.casualGap, needed)} days`, note: `every ~${Math.round(rhythm.casualGap)} days, the ones who drift` },
            {
              label: "Rewards a month",
              value: `~${Math.round(((rhythm.visitsPerMonth * rhythm.stampsPerVisit) / needed) * rhythm.redeemShare)}`,
              note: "at your current visits",
            },
          ].map((t) => (
            <div key={t.label} className="flex flex-col gap-0.5 rounded-xl bg-paper px-4 py-3">
              <span className="text-xs font-semibold text-muted">{t.label}</span>
              <span className="text-xl font-extrabold tabular-nums">{t.value}</span>
              <span className="text-[11px] text-muted">{t.note}</span>
            </div>
          ))}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-[13px]">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-wide text-muted">
                <th className="py-2 pr-2.5 font-bold">Stamps</th>
                <th className="px-2.5 py-2 font-bold">Gives back</th>
                <th className="px-2.5 py-2 font-bold">Regulars earn it in</th>
                <th className="px-2.5 py-2 font-bold">Casual customers</th>
                <th className="py-2 pl-2.5 font-bold" />
              </tr>
            </thead>
            <tbody>
              {[needed - 2, needed, needed + 2].filter((k) => k >= 4).map((k) => {
                const v = verdict(k);
                return (
                  <tr key={k} className={`border-t border-line-soft ${k === needed ? "bg-paper" : ""}`}>
                    <td className="py-2.5 pr-2.5 font-bold">{k}{k === needed ? " (yours)" : ""}</td>
                    <td className="px-2.5 py-2.5 tabular-nums">{hasMoney ? pct(giveBack(k)) : "—"}</td>
                    <td className="px-2.5 py-2.5">{daysFor(rhythm.regularGap, k)} days</td>
                    <td className="px-2.5 py-2.5">{daysFor(rhythm.casualGap, k)} days</td>
                    <td className={`py-2.5 pl-2.5 text-xs font-bold ${v.tone}`}>{v.tag}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </form>
  );
}
