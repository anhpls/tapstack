import { Suspense } from "react";
import Link from "next/link";
import { getCurrentShop } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getDeals, getDrift, getInsights } from "@/lib/data/analytics";
import { pctChange, signed } from "@/lib/utils/format";
import { nowMs, shopClock } from "@/lib/utils/tz";
import { getShopBirthdays } from "@/lib/data/birthdays";
import { getProgramKind } from "@/lib/data/program";
import { say } from "@/lib/domain/units";
import { DealBuilder, type Draft, type Forecast } from "@/components/deals/deal-builder";
import { endDeal, deleteDeal } from "./actions";
import { endOffer, deleteOffer, type OfferInput } from "./offer-actions";
import { DealKind } from "@/components/deals/deal-kind";
import { OfferBuilder } from "@/components/deals/offer-builder";
import { describeOffer, limitLabel, offerStub } from "@/lib/domain/offers";

const DOWS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const DAY = 86400000;
const pad = (n: number) => String(n).padStart(2, "0");

export default function DealsPage({ searchParams }: PageProps<"/business/deals">) {
  return (
    <Suspense fallback={null}>
      <Deals searchParams={searchParams} />
    </Suspense>
  );
}

type Promo = {
  id: string; name: string; multiplier: number; starts_at: string; ends_at: string;
  days_of_week: number[] | null; start_time: string | null; end_time: string | null; audience: string;
};

async function Deals({ searchParams }: { searchParams: PageProps<"/business/deals">["searchParams"] }) {
  const sp = await searchParams;
  const str = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");

  const shop = await getCurrentShop();
  const tz = shop.timezone;
  const canEdit = shop.role !== "staff";
  const supabase = await createClient();
  const [{ data }, results, insights, drift, birthdays, kind, { data: offerRows }, { data: offerStats }] = await Promise.all([
    supabase
      .from("stamp_promos")
      .select("id, name, multiplier, starts_at, ends_at, days_of_week, start_time, end_time, audience")
      .eq("shop_id", shop.id)
      .order("starts_at", { ascending: false }),
    getDeals(shop.id),
    getInsights(shop.id, tz),
    getDrift(shop.id),
    getShopBirthdays(shop.id),
    getProgramKind(shop.id),
    supabase
      .from("offers")
      .select("id, name, kind, item, free_item, value, min_spend, cost_per_use, starts_at, ends_at, days_of_week, start_time, end_time, audience, limit_kind, limit_n, require_code")
      .eq("shop_id", shop.id)
      .order("starts_at", { ascending: false }),
    supabase.rpc("offer_results", { p_shop_id: shop.id }),
  ]);
  const promos = (data ?? []) as Promo[];
  const resultFor = (id: string) => results.find((r) => r.id === id);

  const now = nowMs();
  const t = (iso: string) => new Date(iso).getTime();
  const live = promos.filter((d) => t(d.starts_at) <= now && t(d.ends_at) > now);
  const upcoming = promos.filter((d) => t(d.starts_at) > now).reverse(); // soonest first
  const past = promos.filter((d) => t(d.ends_at) <= now).slice(0, 8);

  // the builder's guesses use this shop's own deal history
  const liftByMult: Record<number, number> = { 2: 0.12, 3: 0.18, 4: 0.22 };
  let fromHistory = false;
  for (const m of [2, 3, 4]) {
    const done = results.filter((r) => r.multiplier === m && r.lift !== null && !r.live);
    if (done.length) {
      liftByMult[m] = Math.max(0, done.reduce((a, r) => a + (r.lift ?? 0), 0) / done.length);
      fromHistory = true;
    }
  }
  const forecast: Forecast = { heat: insights.heat, liftByMult, fromHistory, drifting: drift.length, birthdays, points: kind.points, perVisit: kind.perVisit };

  // open the builder pre-filled? from "plan a deal" or "run again"
  let initial: Draft | undefined;
  let note: string | undefined;
  const planOffer = str("from") === "plan" && str("type") === "offer";
  const editOffer = ((offerRows ?? []) as unknown as OfferRow[]).find((o) => o.id === str("editOffer") && new Date(o.ends_at).getTime() > now);
  // a saved offer back into the builder's shape, dates in the shop's own clock
  const ymdIn = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: tz });
  if (str("from") === "plan" && !planOffer) {
    const mult = Number(str("mult"));
    const aud = str("audience");
    initial = { name: str("name"), multiplier: [2, 3, 4, 5].includes(mult) ? mult : 2, mode: "stretch", start: str("start"), end: str("end"), days: [], from: "", until: "", audience: (["everyone", "new", "drifting", "birthday"].includes(aud) ? aud : "everyone") as Draft["audience"] };
    note = "Filled in from your plan. Check it, then schedule.";
  }
  const editing = promos.find((p) => p.id === str("edit") && t(p.ends_at) > now);
  if (editing) {
    initial = runAgainDraft(editing, tz, false);
    note = "Changes apply right away, also to a deal that’s already live.";
  }
  const again = promos.find((p) => p.id === str("again"));
  if (again) {
    initial = runAgainDraft(again, tz);
    note = "Same settings as last time, moved to the next dates. Check it, then schedule.";
  }

  // nice date + time in the shop's clock
  const day = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: tz });
  const time = (hhmm: string) => {
    const [h, m] = hhmm.split(":").map(Number);
    return `${h % 12 || 12}${m ? `:${pad(m)}` : ""} ${h < 12 ? "AM" : "PM"}`;
  };
  const when = (d: Promo) => {
    const range = `${day(d.starts_at)} – ${day(d.ends_at)}`;
    const days = d.days_of_week?.length ? ` · ${d.days_of_week.map((x) => DOWS[x - 1]).join(" + ")}` : "";
    const hours = d.start_time && d.end_time ? `, ${time(d.start_time)}–${time(d.end_time)}` : "";
    const who = d.audience === "new" ? " · new members" : d.audience === "drifting" ? " · drifting regulars" : d.audience === "birthday" ? " · birthday week" : "";
    return say(`${range}${days}${hours} · ${d.multiplier}x stamps${who}`, kind.points);
  };

  // timeline: 7 days back, 14 ahead, in the shop's clock
  const today = shopClock(new Date(), tz);
  const todayNoon = new Date(`${today.date}T12:00:00Z`).getTime();
  const cols = Array.from({ length: 21 }, (_, i) => {
    const date = new Date(todayNoon + (i - 7) * DAY);
    return { i, dow: DOWS[(today.dow - 1 + i - 7 + 70) % 7], n: date.getUTCDate(), isToday: i === 7, past: i < 7, ymd: date.toISOString().slice(0, 10) };
  });
  const colOf = (iso: string) => {
    const d = shopClock(new Date(iso), tz).date;
    return Math.round((new Date(`${d}T12:00:00Z`).getTime() - todayNoon) / DAY) + 7;
  };
  // boosts and offers share the timeline. offers get their own color so they're easy to tell apart
  const timelineItems = [
    ...promos.map((d) => ({ id: d.id, name: d.name, starts_at: d.starts_at, ends_at: d.ends_at, offer: false })),
    ...((offerRows ?? []) as unknown as { id: string; name: string; starts_at: string; ends_at: string }[]).map((o) => ({ ...o, offer: true })),
  ];
  const bars = timelineItems
    .map((d) => {
      const a = Math.max(0, colOf(d.starts_at));
      const b = Math.min(20, colOf(new Date(t(d.ends_at) - 1).toISOString()));
      if (b < 0 || a > 20 || b < a) return null;
      const state = t(d.ends_at) <= now ? "past" : t(d.starts_at) <= now ? "live" : "soon";
      const r = d.offer ? undefined : resultFor(d.id);
      const name = d.offer ? `Offer · ${d.name}` : d.name;
      const label = state === "past" && r?.lift != null ? `${name} · ${pctChange(r.lift)}` : state === "live" ? `${name} · live` : name;
      const tone = state === "past"
        ? "bg-[#EEEDE8] text-muted"
        : d.offer
          ? state === "live" ? "bg-rose-ink text-white" : "border-2 border-dashed border-rose-ink bg-rose-soft text-rose-ink"
          : state === "live" ? "bg-coral text-white" : "bg-blue text-white";
      return { id: d.id, a, b, state, label, tone };
    })
    .filter((x) => x !== null);

  const soFar = (d: Promo) => {
    const r = resultFor(d.id);
    if (!r) return "";
    if (r.lift === null) return `So far: ${r.visits} visits`;
    return `So far: ${r.visits} visits, ${r.extra >= 0 ? `${r.extra} more` : `${-r.extra} fewer`} than usual`;
  };

  return (
    <div className="flex max-w-[1600px] flex-col gap-5">
      <header>
        <p className="text-[13px] font-semibold text-muted">
          {live.length} live now · {upcoming.length} coming up
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight">Deals</h1>
      </header>

      {canEdit ? (
        <DealKind
          // start over on each edit link, so an earlier pick of offers can't hide the boost being edited
          key={`${str("edit")}|${str("editOffer")}|${str("again")}|${str("from")}`}
          initialKind={planOffer || editOffer ? "offer" : "boost"}
          points={kind.points}
          boosts={<DealBuilder key={str("edit") || str("again") || str("start") || "builder"} forecast={forecast} initial={initial} note={note} editId={editing?.id} />}
          offers={
            <OfferBuilder
              key={editOffer ? `edit-${editOffer.id}` : planOffer ? str("start") + str("kind") : "offers"}
              shopName={shop.name}
              editId={editOffer?.id}
              initial={
                editOffer
                  ? {
                      name: editOffer.name,
                      kind: editOffer.kind as OfferInput["kind"],
                      item: editOffer.item ?? "",
                      free_item: editOffer.free_item ?? "",
                      value: editOffer.value === null ? null : Number(editOffer.value),
                      min_spend: editOffer.min_spend === null ? null : Number(editOffer.min_spend),
                      cost_per_use: editOffer.cost_per_use === null ? null : Number(editOffer.cost_per_use),
                      start: ymdIn(editOffer.starts_at),
                      end: ymdIn(editOffer.ends_at),
                      days: editOffer.days_of_week ?? [],
                      from: editOffer.start_time?.slice(0, 5) ?? "",
                      until: editOffer.end_time?.slice(0, 5) ?? "",
                      audience: editOffer.audience as OfferInput["audience"],
                      limit_kind: editOffer.limit_kind as OfferInput["limit_kind"],
                      limit_n: editOffer.limit_n,
                      require_code: editOffer.require_code,
                    }
                  : planOffer
                  ? {
                      kind: (["bogo", "percent", "amount", "addon", "price"].includes(str("kind")) ? str("kind") : "bogo") as OfferInput["kind"],
                      value: Number(str("value")) || null,
                      cost_per_use: Number(str("cost")) || null,
                      start: str("start"),
                      end: str("end"),
                      days: str("days") ? str("days").split(",").map(Number) : [],
                      from: str("fromT"),
                      until: str("untilT"),
                      audience: (["everyone", "new", "drifting", "birthday"].includes(str("audience")) ? str("audience") : "everyone") as OfferInput["audience"],
                    }
                  : undefined
              }
            />
          }
        />
      ) : (
        <p className="rounded-xl bg-paper px-4 py-3 text-sm text-muted">Only owners and managers can create deals.</p>
      )}

      <section aria-label="Timeline" className="flex flex-col gap-3 rounded-2xl border border-line bg-white px-5 py-4">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-[15px] font-bold">Last week and the next two</h2>
          <span className="flex flex-wrap items-center gap-3 text-xs text-muted">
            <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-coral" />Boost</span>
            <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-rose-ink" />Offer</span>
            <span>Solid = live, lighter = coming up</span>
          </span>
        </div>
        <div className="overflow-x-auto">
          <div className="min-w-[720px]">
            <div className="grid grid-cols-[repeat(21,minmax(0,1fr))] gap-[3px] text-center text-[10px] font-bold">
              {cols.map((c) => (
                <span key={c.i} className={`flex flex-col gap-0.5 rounded-md py-1 ${c.isToday ? "bg-ink text-white" : c.past ? "bg-paper text-[#B7C3BE]" : "text-muted"}`}>
                  <span>{c.dow}</span>
                  <span className="text-xs">{c.n}</span>
                </span>
              ))}
            </div>
            <div className="mt-1.5 flex flex-col gap-1.5">
              {bars.length === 0 && <p className="py-3 text-center text-sm text-muted">Nothing running these three weeks.</p>}
              {bars.map((b) => (
                <div key={b.id} className="grid grid-cols-[repeat(21,minmax(0,1fr))] gap-[3px]">
                  <span
                    title={b.label}
                    className={`flex h-[26px] items-center overflow-hidden whitespace-nowrap rounded-lg px-2.5 text-xs font-bold ${b.tone}`}
                    style={{ gridColumn: `${b.a + 1} / ${b.b + 2}` }}
                  >
                    {b.label}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <section aria-label="Live and coming up" className="flex flex-col rounded-2xl border border-line bg-white px-5 py-4">
          <h2 className="mb-2 text-[15px] font-bold">Live and coming up</h2>
          {[...live, ...upcoming].length === 0 && <p className="py-4 text-sm text-muted">Nothing scheduled. Pick a template above to start one.</p>}
          {[...live, ...upcoming].map((d) => {
            const isLive = t(d.starts_at) <= now;
            return (
              <div key={d.id} className="flex items-center gap-3 border-t border-line-soft py-3">
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 text-sm font-bold">
                    {d.name}
                    <span className={`rounded-full px-2 py-0.5 text-[11px] ${isLive ? "bg-sage-soft text-sage-ink" : "bg-blue-soft text-blue-ink"}`}>{isLive ? "Live" : `Starts ${day(d.starts_at)}`}</span>
                  </p>
                  <p className="text-xs text-muted">{when(d)}</p>
                  {isLive && <p className="text-xs text-ink-soft">{soFar(d)}</p>}
                </div>
                {canEdit && (
                  <div className="flex gap-1.5">
                    <Link href={`/business/deals?edit=${d.id}`} scroll={false} className="whitespace-nowrap rounded-full border border-[#D5D9D2] px-3 py-1.5 text-xs font-bold hover:border-ink">Edit</Link>
                    <form action={isLive ? endDeal.bind(null, d.id) : deleteDeal.bind(null, d.id)}>
                      <button className="whitespace-nowrap rounded-full border border-[#D5D9D2] px-3 py-1.5 text-xs font-bold hover:border-ink">{isLive ? "End now" : "Cancel"}</button>
                    </form>
                  </div>
                )}
              </div>
            );
          })}
        </section>

        <section aria-label="How past deals did" className="flex flex-col rounded-2xl border border-line bg-white px-5 py-4">
          <h2 className="mb-2 text-[15px] font-bold">How past deals did</h2>
          {past.length === 0 && <p className="py-4 text-sm text-muted">Results show up here after your first deal ends.</p>}
          {past.map((d) => {
            const r = resultFor(d.id);
            return (
              <div key={d.id} className="flex items-center gap-3 border-t border-line-soft py-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold">{d.name}</p>
                  <p className="text-xs text-muted">{when(d)}{r ? ` · ${r.new_members} new member${r.new_members === 1 ? "" : "s"}` : ""}</p>
                </div>
                <div className="flex flex-col items-end">
                  <span className={`text-[15px] font-extrabold tabular-nums ${r?.lift != null && r.lift < 0 ? "text-rose-ink" : "text-sage-ink"}`}>
                    {r?.lift == null ? "—" : pctChange(r.lift)}
                  </span>
                  <span className="text-[11px] text-muted">{r ? `${signed(r.extra)} visits` : ""}</span>
                </div>
                {canEdit && (
                  <Link href={`/business/deals?again=${d.id}`} scroll={false} className="rounded-full border border-[#D5D9D2] px-3 py-1.5 text-xs font-bold hover:border-ink">
                    Run again
                  </Link>
                )}
              </div>
            );
          })}
        </section>
      </div>

      <OffersList rows={(offerRows ?? []) as unknown as OfferRow[]} stats={(offerStats ?? []) as unknown as OfferStat[]} canEdit={canEdit} day={day} />
    </div>
  );
}

// same deal, moved forward to start on the same weekday next time
function runAgainDraft(d: Promo, tz: string, shift = true): Draft {
  const start = new Date(d.starts_at);
  const lengthMs = new Date(d.ends_at).getTime() - start.getTime();
  // keep the weekday and time of day, jump forward whole weeks until it's in the future
  const weeks = shift ? Math.max(1, Math.ceil((Date.now() - start.getTime()) / (7 * DAY))) : 0;
  const s = new Date(start.getTime() + weeks * 7 * DAY);
  const e = new Date(s.getTime() + lengthMs);
  const localStr = (x: Date) => {
    const c = new Date(x.toLocaleString("en-US", { timeZone: tz }));
    return `${c.getFullYear()}-${pad(c.getMonth() + 1)}-${pad(c.getDate())}T${pad(c.getHours())}:${pad(c.getMinutes())}`;
  };
  const repeat = !!d.days_of_week?.length || !!d.start_time;
  return {
    name: d.name,
    multiplier: d.multiplier,
    mode: repeat ? "repeat" : "stretch",
    start: repeat ? localStr(s).slice(0, 10) : localStr(s),
    end: repeat ? localStr(e).slice(0, 10) : localStr(e),
    days: d.days_of_week ?? [],
    from: d.start_time?.slice(0, 5) ?? "",
    until: d.end_time?.slice(0, 5) ?? "",
    audience: (["everyone", "new", "drifting", "birthday"].includes(d.audience) ? d.audience : "everyone") as Draft["audience"],
  };
}

type OfferRow = {
  id: string; name: string; kind: string; item: string | null; free_item: string | null; value: number | null; min_spend: number | null; cost_per_use: number | null;
  starts_at: string; ends_at: string; days_of_week: number[] | null; start_time: string | null; end_time: string | null;
  audience: string; limit_kind: string; limit_n: number | null; require_code: boolean;
};
type OfferStat = { id: string; uses: number; people: number; visits: number; expected: number; new_members: number; came_back: number; est_cost: number };

// offers, live and past, with how each one did
function OffersList({ rows, stats, canEdit, day }: { rows: OfferRow[]; stats: OfferStat[]; canEdit: boolean; day: (iso: string) => string }) {
  if (!rows.length) return null;
  const now = nowMs();
  const statFor = (id: string) => stats.find((x) => x.id === id);
  const who = (a: string) => (a === "new" ? " · new members" : a === "drifting" ? " · drifting regulars" : a === "birthday" ? " · birthday week" : "");
  return (
    <section aria-label="Offers" className="flex flex-col rounded-2xl border border-line bg-white px-5 py-4">
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <h2 className="text-[15px] font-bold">Offers</h2>
        <span className="text-xs text-muted">Cost is an estimate from what you entered, until a register is connected</span>
      </div>
      {rows.map((o) => {
        const st = statFor(o.id);
        const live = new Date(o.starts_at).getTime() <= now && new Date(o.ends_at).getTime() > now;
        const soon = new Date(o.starts_at).getTime() > now;
        const extra = st && Number(st.expected) > 0 ? Math.round(st.visits - Number(st.expected)) : null;
        const lift = st && Number(st.expected) > 0 ? (st.visits - Number(st.expected)) / Number(st.expected) : null;
        return (
          <div key={o.id} className="flex flex-wrap items-center gap-3 border-t border-line-soft py-3">
            <span className="flex h-10 min-w-12 items-center justify-center rounded-xl bg-rose-soft px-2 text-sm font-black text-rose-ink">{offerStub(o)}</span>
            <div className="min-w-[220px] flex-1">
              <p className="flex items-center gap-2 text-sm font-bold">
                {o.name}
                <span className={`rounded-full px-2 py-0.5 text-[11px] ${live ? "bg-sage-soft text-sage-ink" : soon ? "bg-blue-soft text-blue-ink" : "bg-paper text-muted"}`}>{live ? "Live" : soon ? `Starts ${day(o.starts_at)}` : "Ended"}</span>
                {o.require_code && <span className="rounded-full bg-paper px-2 py-0.5 text-[11px] text-muted">Phone code</span>}
              </p>
              <p className="text-xs text-muted">
                {o.name !== describeOffer(o) ? `${describeOffer(o)} · ` : ""}{day(o.starts_at)} – {day(o.ends_at)} · {limitLabel(o.limit_kind, o.limit_n).toLowerCase()}{who(o.audience)}
              </p>
            </div>
            {st && !soon && (
              <div className="flex gap-5 text-right text-xs text-muted">
                <span className="flex flex-col"><b className="text-sm text-ink">{st.uses}</b>used</span>
                <span className="flex flex-col"><b className="text-sm text-ink">{st.people}</b>people</span>
                <span className="flex flex-col"><b className={`text-sm ${extra !== null && extra < 0 ? "text-rose-ink" : "text-sage-ink"}`}>{lift === null ? "—" : `${lift >= 0 ? "+" : ""}${Math.round(lift * 100)}%`}</b>visits</span>
                <span className="flex flex-col"><b className="text-sm text-ink">{st.came_back}</b>came back</span>
                <span className="flex flex-col"><b className="text-sm text-ink">${Math.round(Number(st.est_cost))}</b>cost</span>
              </div>
            )}
            {canEdit && (live || soon) && (
              <div className="flex gap-1.5">
                <Link href={`/business/deals?editOffer=${o.id}`} scroll={false} className="whitespace-nowrap rounded-full border border-[#D5D9D2] px-3 py-1.5 text-xs font-bold hover:border-ink">Edit</Link>
                <form action={live ? endOffer.bind(null, o.id) : deleteOffer.bind(null, o.id)}>
                  <button className="whitespace-nowrap rounded-full border border-[#D5D9D2] px-3 py-1.5 text-xs font-bold hover:border-ink">{live ? "End now" : "Cancel"}</button>
                </form>
              </div>
            )}
          </div>
        );
      })}
    </section>
  );
}
