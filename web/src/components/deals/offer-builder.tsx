"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { X, Tag } from "lucide-react";
import { addOffer, updateOffer, type OfferInput } from "@/app/business/deals/offer-actions";
import { OFFER_KINDS, describeOffer, limitLabel, offerStub } from "@/lib/domain/offers";

const DOWS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const pad = (n: number) => String(n).padStart(2, "0");
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const plus = (days: number) => ymd(new Date(Date.now() + days * 86400000));

const blank = (): OfferInput => ({
  name: "", kind: "bogo", item: "", free_item: "", value: null, min_spend: null, cost_per_use: null,
  start: plus(0), end: plus(14), days: [], from: "", until: "", audience: "everyone",
  limit_kind: "once", limit_n: null, require_code: false,
});

// one tap starting points. everything stays editable
const STARTERS: { label: string; sub: string; draft: Partial<OfferInput> }[] = [
  { label: "Buy 1 get 1", sub: "Bring a friend", draft: { kind: "bogo", item: "Latte" } },
  { label: "% off something", sub: "An item or a category", draft: { kind: "percent", value: 20, item: "Pastries" } },
  { label: "$ off a big order", sub: "Lifts the average bill", draft: { kind: "amount", value: 5, min_spend: 30 } },
  { label: "Free add-on", sub: "Cheapest way to say thanks", draft: { kind: "addon", free_item: "Topping", item: "Drink" } },
  { label: "Happy hour price", sub: "Fill slow afternoons", draft: { kind: "price", value: 3, item: "Lattes", days: [2, 3, 4], from: "14:00", until: "17:00", limit_kind: "none" } },
  { label: "First visit treat", sub: "For new members only", draft: { kind: "percent", value: 15, audience: "new" } },
  { label: "Come back offer", sub: "For drifting regulars", draft: { kind: "addon", free_item: "Pastry", audience: "drifting" } },
];

// initial = a plan from Insights' "what if", opens the builder filled in
export function OfferBuilder({ shopName, initial, editId }: { shopName: string; initial?: Partial<OfferInput>; editId?: string }) {
  const router = useRouter();
  const [o, setO] = useState<OfferInput | null>(initial ? { ...blank(), ...initial } : null);
  const [nameEdited, setNameEdited] = useState(!!editId); // editing keeps the saved name
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const set = (p: Partial<OfferInput>) => setO((x) => (x ? { ...x, ...p } : x));
  const open = (draft: Partial<OfferInput>) => {
    setO({ ...blank(), ...draft });
    setNameEdited(false);
    setError(null);
  };

  // the name follows the offer until they type their own
  const auto = o ? describeOffer(o) : "";
  const name = o && nameEdited ? o.name : auto;

  // clear ?editOffer= etc so clicking the same edit again counts as a new link
  const close = () => {
    setO(null);
    setError(null);
    if (window.location.search) router.replace("/business/deals", { scroll: false });
  };

  const submit = () =>
    o &&
    start(async () => {
      const err = editId ? await updateOffer(editId, { ...o, name }) : await addOffer({ ...o, name });
      if (err) return setError(err);
      setO(null);
      router.replace("/business/deals", { scroll: false });
      router.refresh();
    });

  const field = "w-full rounded-[10px] border border-line px-3 py-2.5 text-sm outline-none focus:border-ink";
  const pill = (on: boolean) => `rounded-full border-[1.5px] px-3 py-2 text-xs font-bold ${on ? "border-ink bg-paper" : "border-line bg-white hover:border-ink"}`;
  const num = (v: string) => (v === "" ? null : Number(v.replace(/[$,%\s]/g, "")));

  return (
    <>
      <section aria-label="Start an offer" className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-[0.8px] text-muted">Start an offer</span>
          <button type="button" onClick={() => open({})} className="flex h-10 items-center gap-2 rounded-full bg-ink px-4 text-[13px] font-bold text-white hover:bg-[#46574F]">
            <Tag className="size-4" /> New offer
          </button>
        </div>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 xl:grid-cols-7">
          {STARTERS.map((s) => (
            <button key={s.label} type="button" onClick={() => open(s.draft)} className="flex flex-col gap-1.5 rounded-[14px] border border-line bg-white px-3.5 py-3 text-left transition hover:-translate-y-px hover:border-ink">
              <span className="flex h-8 w-fit min-w-8 items-center justify-center rounded-[9px] bg-rose-soft px-1.5 text-xs font-black text-rose-ink">{offerStub({ kind: s.draft.kind ?? "bogo", item: null, value: s.draft.value ?? null, min_spend: null })}</span>
              <span className="text-[13px] font-bold">{s.label}</span>
              <span className="text-[11px] text-muted">{s.sub}</span>
            </button>
          ))}
        </div>
      </section>

      {o && (
        <div className="fixed inset-0 z-30 flex justify-end">
          <button aria-label="Close" onClick={close} className="flex-1 bg-ink/20" />
          <aside aria-label="Offer builder" className="flex w-[520px] max-w-full animate-rise flex-col gap-[18px] overflow-y-auto border-l border-line bg-white px-6 py-5 shadow-[-18px_0_40px_rgba(30,43,42,0.10)]">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">{editId ? "Edit offer" : "New offer"}</h2>
              <button type="button" aria-label="Close" onClick={close} className="flex size-9 items-center justify-center rounded-[10px] hover:bg-hover"><X className="size-[18px]" /></button>
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-[13px] font-bold">What’s the offer?</span>
              <div className="grid grid-cols-5 gap-1.5">
                {OFFER_KINDS.map((k) => (
                  <button key={k.key} type="button" onClick={() => set({ kind: k.key })} className={`flex flex-col items-center gap-1 rounded-xl border-2 px-1 py-2.5 ${o.kind === k.key ? "border-ink bg-paper" : "border-line hover:border-ink"}`}>
                    <span className="text-lg font-black">{k.big}</span>
                    <span className="text-center text-[10px] font-bold leading-tight text-muted">{k.name}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* only the fields this kind of offer needs, every value is theirs */}
            <div className="grid grid-cols-2 gap-3">
              {o.kind === "percent" && (
                <Field label="Percent off" hint="1 to 90">
                  <input inputMode="numeric" value={o.value ?? ""} onChange={(e) => set({ value: num(e.target.value) })} placeholder="20" className={field} />
                </Field>
              )}
              {(o.kind === "amount" || o.kind === "price") && (
                <Field label={o.kind === "amount" ? "Amount off" : "Special price"} hint={o.kind === "price" ? "What it costs during the offer" : ""}>
                  <input inputMode="decimal" value={o.value ?? ""} onChange={(e) => set({ value: num(e.target.value) })} placeholder={o.kind === "amount" ? "5" : "3.00"} className={field} />
                </Field>
              )}
              {o.kind === "addon" && (
                <Field label="What they get free" hint="A topping, a side, an extra shot">
                  <input value={o.free_item} onChange={(e) => set({ free_item: e.target.value })} maxLength={60} placeholder="Boba topping" className={field} />
                </Field>
              )}
              <Field label={o.kind === "addon" ? "With" : "On what"} hint="Leave blank for anything">
                <input value={o.item} onChange={(e) => set({ item: e.target.value })} maxLength={60} placeholder={o.kind === "bogo" ? "Latte" : "Anything"} className={field} />
              </Field>
              {(o.kind === "percent" || o.kind === "amount") && (
                <Field label="Minimum bill" hint="Optional">
                  <input inputMode="decimal" value={o.min_spend ?? ""} onChange={(e) => set({ min_spend: num(e.target.value) })} placeholder="30" className={field} />
                </Field>
              )}
              {(o.kind === "bogo" || o.kind === "addon" || o.kind === "price") && (
                <Field label="What each use costs you" hint="Your cost, not the menu price. For results.">
                  <input inputMode="decimal" value={o.cost_per_use ?? ""} onChange={(e) => set({ cost_per_use: num(e.target.value) })} placeholder="1.50" className={field} />
                </Field>
              )}
            </div>

            <Field label="Name customers see" hint="Filled in for you. Change it if you like.">
              <input value={name} onChange={(e) => { setNameEdited(true); set({ name: e.target.value }); }} maxLength={60} className={field} />
            </Field>

            <div className="flex flex-col gap-2">
              <span className="text-[13px] font-bold">When</span>
              <div className="grid grid-cols-2 gap-2">
                <label className="flex flex-col gap-1 text-[11px] text-muted">From<input type="date" value={o.start} onChange={(e) => set({ start: e.target.value })} className={field} /></label>
                <label className="flex flex-col gap-1 text-[11px] text-muted">Until<input type="date" value={o.end} onChange={(e) => set({ end: e.target.value })} className={field} /></label>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {DOWS.map((d, i) => {
                  const on = o.days.includes(i + 1);
                  return (
                    <button key={d} type="button" onClick={() => set({ days: on ? o.days.filter((x) => x !== i + 1) : [...o.days, i + 1] })} className={`h-9 w-[46px] rounded-[10px] border-[1.5px] text-xs font-bold ${on ? "border-ink bg-ink text-white" : "border-line hover:border-ink"}`}>{d}</button>
                  );
                })}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <label className="flex flex-col gap-1 text-[11px] text-muted">Only from (optional)<input type="time" value={o.from} onChange={(e) => set({ from: e.target.value })} className={field} /></label>
                <label className="flex flex-col gap-1 text-[11px] text-muted">To<input type="time" value={o.until} onChange={(e) => set({ until: e.target.value })} className={field} /></label>
              </div>
              <span className="text-[11px] text-muted">No days picked = every day. No times = all day.</span>
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-[13px] font-bold">Who it’s for</span>
              <div className="flex flex-wrap gap-1.5">
                {([["everyone", "Everyone"], ["new", "New members (first 14 days)"], ["drifting", "Drifting regulars"], ["birthday", "Birthday this week"]] as const).map(([k, l]) => (
                  <button key={k} type="button" onClick={() => set({ audience: k })} className={pill(o.audience === k)}>{l}</button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-[13px] font-bold">Limit</span>
              <div className="flex flex-wrap items-center gap-1.5">
                {([["once", "Once per customer"], ["weekly", "Per customer a week"], ["first", "First N people"], ["none", "No limit"]] as const).map(([k, l]) => (
                  <button key={k} type="button" onClick={() => set({ limit_kind: k, limit_n: k === "weekly" ? o.limit_n ?? 1 : k === "first" ? o.limit_n ?? 50 : null })} className={pill(o.limit_kind === k)}>{l}</button>
                ))}
                {(o.limit_kind === "weekly" || o.limit_kind === "first") && (
                  <input inputMode="numeric" aria-label="Limit number" value={o.limit_n ?? ""} onChange={(e) => set({ limit_n: num(e.target.value) })} className="h-9 w-20 rounded-full border border-line px-3 text-sm font-bold outline-none focus:border-ink" />
                )}
              </div>
            </div>

            <label className="flex items-start gap-3 rounded-[14px] border border-line p-3.5">
              <input type="checkbox" checked={o.require_code} onChange={(e) => set({ require_code: e.target.checked })} className="mt-0.5 size-4 accent-ink" />
              <span className="flex flex-col gap-0.5">
                <span className="text-[13px] font-bold">Ask for the code on their phone</span>
                <span className="text-xs text-muted">They tap the offer in the app and get a 4 digit code. Staff check it matches before using it. Stops people using offers that aren’t theirs.</span>
              </span>
            </label>

            {/* the coupon they'll see */}
            <div className="flex flex-col gap-1.5">
              <span className="text-[13px] font-bold">How it looks in the app</span>
              <div className="flex flex-col gap-2 rounded-[18px] bg-ink p-3.5">
                <div className="flex overflow-hidden rounded-2xl bg-[#FBEDE8] text-rose-ink">
                  <div className="flex flex-1 flex-col gap-1 px-4 py-3.5">
                    <span className="text-[11px] font-extrabold tracking-wider">{shopName.toUpperCase()} · OFFER</span>
                    <span className="text-lg font-black leading-tight">{name || "Your offer"}</span>
                    <span className="text-xs">
                      {o.days.length && o.days.length < 7 ? [...o.days].sort((a, b) => a - b).map((d) => DOWS[d - 1]).join(", ") : "Every day"}
                      {o.from && o.until ? `, ${o.from}–${o.until}` : ""} · ends {o.end}
                    </span>
                  </div>
                  <div className="flex w-24 flex-col items-center justify-center gap-1 border-l-2 border-dashed border-rose-ink/35">
                    <span className="text-2xl font-black leading-none">{offerStub(o)}</span>
                    <span className="px-1 text-center text-[9px] font-extrabold uppercase">{limitLabel(o.limit_kind, o.limit_n)}</span>
                  </div>
                </div>
                <span className="text-center text-[11px] text-[#B7C3BE]">{o.require_code ? "They tap it for a code to show staff" : "They show their card, staff tap Use"}</span>
              </div>
            </div>

            <p className="rounded-[14px] bg-paper px-4 py-3 text-xs text-ink-soft">Results show up under Offers after it starts: uses, people, extra visits vs a normal week, who came back, and roughly what it cost you.</p>
            {error && <p className="text-[13px] font-semibold text-rose-ink">{error}</p>}
            <button type="button" disabled={pending} onClick={submit} className="h-11 shrink-0 rounded-full bg-ink text-sm font-bold text-white disabled:opacity-50">
              {pending ? "Saving…" : editId ? "Save changes" : "Schedule offer"}
            </button>
          </aside>
        </div>
      )}
    </>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-[13px] font-bold">{label}</span>
      {children}
      {hint && <span className="text-[11px] text-muted">{hint}</span>}
    </label>
  );
}
