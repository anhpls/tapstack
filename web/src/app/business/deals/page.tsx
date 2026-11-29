import { Suspense } from "react";
import Link from "next/link";
import { getCurrentShop } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getDeals, getDrift, getInsights } from "@/lib/analytics";
import { pctChange, signed } from "@/lib/format";
import { nowMs, shopClock } from "@/lib/tz";
import { DealBuilder, type Draft, type Forecast } from "@/components/deal-builder";
import { endDeal, deleteDeal } from "./actions";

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
  const [{ data }, results, insights, drift] = await Promise.all([
    supabase
      .from("stamp_promos")
      .select("id, name, multiplier, starts_at, ends_at, days_of_week, start_time, end_time, audience")
      .eq("shop_id", shop.id)
      .order("starts_at", { ascending: false }),
    getDeals(shop.id),
    getInsights(shop.id, tz),
    getDrift(shop.id),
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
  const forecast: Forecast = { heat: insights.heat, liftByMult, fromHistory, drifting: drift.length };

  // open the builder pre-filled? from "plan a deal" or "run again"
  let initial: Draft | undefined;
  let note: string | undefined;
  if (str("from") === "plan") {
    const mult = Number(str("mult"));
    initial = { name: str("name"), multiplier: [2, 3, 4, 5].includes(mult) ? mult : 2, mode: "stretch", start: str("start"), end: str("end"), days: [], from: "", until: "", audience: "everyone" };
    note = "Filled in from your plan. Check it, then schedule.";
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
    const who = d.audience === "new" ? " · new members" : d.audience === "drifting" ? " · drifting regulars" : "";
    return `${range}${days}${hours} · ${d.multiplier}x stamps${who}`;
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
  const bars = promos
    .map((d) => {
      const a = Math.max(0, colOf(d.starts_at));
      const b = Math.min(20, colOf(new Date(t(d.ends_at) - 1).toISOString()));
      if (b < 0 || a > 20 || b < a) return null;
      const state = t(d.ends_at) <= now ? "past" : t(d.starts_at) <= now ? "live" : "soon";
      const r = resultFor(d.id);
      const label = state === "past" && r?.lift != null ? `${d.name} · ${pctChange(r.lift)}` : state === "live" ? `${d.name} · live` : d.name;
      return { id: d.id, a, b, state, label };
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
        <DealBuilder key={str("again") || str("start") || "builder"} forecast={forecast} initial={initial} note={note} />
      ) : (
        <p className="rounded-xl bg-paper px-4 py-3 text-sm text-muted">Only owners and managers can create deals.</p>
      )}

      <section aria-label="Timeline" className="flex flex-col gap-3 rounded-2xl border border-line bg-white px-5 py-4">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-[15px] font-bold">Last week and the next two</h2>
          <span className="text-xs text-muted">Bars show when each deal runs</span>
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
                    className={`flex h-[26px] items-center overflow-hidden whitespace-nowrap rounded-lg px-2.5 text-xs font-bold ${b.state === "live" ? "bg-coral text-white" : b.state === "soon" ? "bg-blue text-white" : "bg-[#EEEDE8] text-muted"}`}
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
                  <form action={isLive ? endDeal.bind(null, d.id) : deleteDeal.bind(null, d.id)}>
                    <button className="whitespace-nowrap rounded-full border border-[#D5D9D2] px-3 py-1.5 text-xs font-bold hover:border-ink">{isLive ? "End now" : "Cancel"}</button>
                  </form>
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
    </div>
  );
}

// same deal, moved forward to start on the same weekday next time
function runAgainDraft(d: Promo, tz: string): Draft {
  const start = new Date(d.starts_at);
  const lengthMs = new Date(d.ends_at).getTime() - start.getTime();
  // keep the weekday and time of day, jump forward whole weeks until it's in the future
  const weeks = Math.max(1, Math.ceil((Date.now() - start.getTime()) / (7 * DAY)));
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
    audience: (["everyone", "new", "drifting"].includes(d.audience) ? d.audience : "everyone") as Draft["audience"],
  };
}
