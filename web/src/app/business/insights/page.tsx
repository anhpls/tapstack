import { Suspense } from "react";
import Link from "next/link";
import { getCurrentShop } from "@/lib/auth";
import { getProgramKind } from "@/lib/data/program";
import { getShopBirthdays } from "@/lib/data/birthdays";
import { getCustomers, type Status } from "@/lib/data/customers";
import { getDayEvents, getDeals, getDrift, getInsights, type DealResult, type InsightsData } from "@/lib/data/analytics";
import { hourLabel, hourShort, shopClock } from "@/lib/utils/tz";
import { DealBoard } from "@/components/insights/deal-board";
import { DriftList } from "@/components/insights/drift-list";
import { DealSimulator, type SimInputs } from "@/components/insights/deal-simulator";
import { DayReplay } from "@/components/insights/day-replay";

// sage scale, quiet -> busy
const SCALE = ["#F1F4F1", "#DCE5DF", "#C9D6CF", "#A9BFB3", "#8FA89B", "#5E7F6E"];
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const card = "flex flex-col gap-4 rounded-[18px] border border-line bg-white px-5 py-4";
const kicker = "text-xs font-bold uppercase tracking-wider text-muted";
const title = "mt-1 text-base font-bold tracking-tight";
const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0);

export default function InsightsPage({ searchParams }: PageProps<"/business/insights">) {
  return (
    <Suspense fallback={null}>
      <Insights searchParams={searchParams} />
    </Suspense>
  );
}

async function Insights({ searchParams }: { searchParams: PageProps<"/business/insights">["searchParams"] }) {
  const sp = await searchParams;
  const replayToday = sp.replay === "today";

  const shop = await getCurrentShop();
  const tz = shop.timezone;
  const clock = shopClock(new Date(), tz);
  // yesterday in the shop's timezone (noon avoids daylight saving edge cases)
  const yesterday = shopClock(new Date(new Date(`${clock.date}T12:00:00Z`).getTime() - 86400000), tz).date;

  const [data, deals, drift, { customers }, events, kind, bdays] = await Promise.all([
    getInsights(shop.id, tz),
    getDeals(shop.id),
    getDrift(shop.id),
    getCustomers(shop.id),
    getDayEvents(shop.id, replayToday ? clock.date : yesterday, tz),
    getProgramKind(shop.id),
    getShopBirthdays(shop.id),
  ]);

  return (
    <div className="flex max-w-[1600px] flex-col gap-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-muted">{data.loop.joined} members · last 90 days and more</p>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight">Insights</h1>
        </div>
        <nav aria-label="Jump to" className="flex flex-wrap gap-2">
          {[["#plan", "Plan a deal"], ["#people", "Customers"], ["#rewards", "Rewards"], ["#timing", "Timing"]].map(([href, label]) => (
            <a key={href} href={href} className="rounded-full border border-line bg-white px-3.5 py-2 text-[13px] font-bold hover:border-ink">
              {label}
            </a>
          ))}
        </nav>
      </header>

      <DealSimulator inputs={{ ...simInputs(data, deals), stampsPerVisit: kind.perVisit, points: kind.points, avgBill: kind.bill, drifting: drift.length, birthdaysSaved: bdays.saved, members: bdays.members }} />
      <DealBoard deals={deals} tz={tz} points={kind.points} />

      <div id="people" className="grid items-start gap-4 lg:grid-cols-[3fr_2fr]">
        <Groups customers={customers} />
        <Sources sources={data.sources} />
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-[3fr_2fr]">
        <Loop loop={data.loop} />
        <DriftList items={drift} />
      </div>

      <RewardHealth rewards={data.rewards} stall={data.stall} />
      <Cohorts cohorts={data.cohorts} today={clock.date} />

      <div id="timing" className="grid items-start gap-4 lg:grid-cols-[3fr_2fr]">
        <Forecast week={data.week} today={clock.dow} />
        <Rhythm gaps={data.gaps} />
      </div>

      <Heatmap heat={data.heat} />

      <div className="flex flex-col gap-2">
        <div className="flex gap-2 self-end">
          {[["", "Yesterday"], ["today", "Today"]].map(([v, label]) => (
            <Link
              key={label}
              href={v ? `/business/insights?replay=${v}#replay` : "/business/insights#replay"}
              scroll={false}
              className={`rounded-full px-3.5 py-1.5 text-[13px] font-bold ${(v === "today") === replayToday ? "bg-ink text-white" : "border border-line bg-white"}`}
            >
              {label}
            </Link>
          ))}
        </div>
        <div id="replay">
          <DayReplay events={events} label={replayToday ? "Today" : "Yesterday"} tz={tz} />
        </div>
      </div>
    </div>
  );
}

// numbers the "what if" planner starts from
function simInputs(data: InsightsData, deals: DealResult[]): Omit<SimInputs, "avgBill" | "drifting" | "birthdaysSaved" | "members"> {
  const sum = (f: (h: InsightsData["heat"][number]) => boolean) => data.heat.filter(f).reduce((a, h) => a + h.n, 0);
  const weeks = 30 / 7; // heat covers the last 30 days
  // real visits only. a new shop with no history just sees small numbers
  const thin = sum(() => true) < 20;
  const baseline = {
    quiet: sum((h) => (h.dow === 2 || h.dow === 3) && h.hour >= 14 && h.hour < 17) / (weeks * 2),
    weekend: sum((h) => h.dow >= 6) / (weeks * 2),
    all: sum(() => true) / 30,
  };

  // average lift this shop actually got for each multiplier, else a careful default
  const defaults: Record<number, number> = { 2: 0.12, 3: 0.18, 4: 0.22 };
  const liftByMult: Record<number, number> = { ...defaults };
  let fromHistory = false;
  for (const m of [2, 3, 4]) {
    const past = deals.filter((d) => d.multiplier === m && d.lift !== null && !d.live);
    if (past.length) {
      liftByMult[m] = Math.max(0, past.reduce((a, d) => a + (d.lift ?? 0), 0) / past.length);
      fromHistory = true;
    }
  }
  const extraTotal = deals.reduce((a, d) => a + Math.max(d.extra, 0), 0);
  const newTotal = deals.reduce((a, d) => a + d.new_members, 0);
  return { baseline, thin, liftByMult, fromHistory, newPerExtra: extraTotal > 3 ? newTotal / extraTotal : 0.25, stampsPerVisit: 1.2 };
}

const groupColor: Record<Status, string> = {
  Regular: "#3D5568",
  "Reward ready": "#C9735F",
  New: "#8FA89B",
  "Slipping away": "#C9A57E",
  Lapsed: "#C9D6CF",
};
const groupRule: Record<Status, string> = {
  Regular: "Coming in on their normal rhythm",
  "Reward ready": "Card is full, reward waiting",
  New: "Joined in the last 2 weeks",
  "Slipping away": "30 to 45 days since a visit",
  Lapsed: "No visit in 45+ days",
};

function Groups({ customers }: { customers: Awaited<ReturnType<typeof getCustomers>>["customers"] }) {
  const total = customers.length;
  const visits = customers.reduce((a, c) => a + c.visits, 0);
  const groups = (Object.keys(groupColor) as Status[]).map((s) => {
    const list = customers.filter((c) => c.status === s);
    return { name: s, n: list.length, v: list.reduce((a, c) => a + c.visits, 0) };
  });
  const reg = groups.find((g) => g.name === "Regular")!;

  return (
    <section aria-label="Customer groups" className={card}>
      <div>
        <p className={kicker}>Who keeps you busy</p>
        <h2 className={title}>
          {total ? `Regulars are ${pct(reg.n, total)}% of members but ${pct(reg.v, visits)}% of visits` : "No members yet"}
        </h2>
      </div>
      {total > 0 && (
        <>
          {[["Share of members", "n", total], ["Share of visits", "v", visits]].map(([label, key, of]) => (
            <div key={label as string} className="flex flex-col gap-1.5">
              <p className="text-xs font-bold text-muted">{label}</p>
              <div className="flex h-5 gap-0.5 overflow-hidden rounded-md">
                {groups.map((g) => (
                  <span
                    key={g.name}
                    title={`${g.name}: ${pct(g[key as "n" | "v"], of as number)}%`}
                    style={{ width: `${pct(g[key as "n" | "v"], of as number)}%`, background: groupColor[g.name] }}
                  />
                ))}
              </div>
            </div>
          ))}
          <div className="grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-2.5">
            {groups.map((g) => (
              <div key={g.name} className="flex flex-col gap-1 rounded-xl bg-paper px-3.5 py-3">
                <span className="flex items-center gap-2 text-[13px] font-bold">
                  <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: groupColor[g.name] }} />
                  {g.name}
                </span>
                <span className="text-lg font-extrabold tabular-nums">{g.n}</span>
                <span className="text-xs text-muted">{groupRule[g.name]}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  );
}

const sourceInfo: Record<string, [string, string]> = {
  nfc: ["Tapped the counter sticker", "#3D5568"],
  qr: ["Scanned the QR code", "#7E97A8"],
  transfer: ["Moved a paper card", "#C9A57E"],
  app: ["Found you in the app", "#8FA89B"],
  staff: ["Added at the counter", "#5E7F6E"],
  unknown: ["Not tracked yet", "#DCE5DF"],
};

function Sources({ sources }: { sources: InsightsData["sources"] }) {
  const total = sources.reduce((a, s) => a + s.n, 0);
  const sorted = sources.slice().sort((a, b) => (a.source === "unknown" ? 1 : b.source === "unknown" ? -1 : b.n - a.n));
  const tracked = sources.filter((s) => s.source !== "unknown").reduce((a, s) => a + s.n, 0);

  return (
    <section aria-label="Where members come from" className={card}>
      <div>
        <p className={kicker}>Where members come from</p>
        <h2 className={title}>{tracked ? "How people joined your card" : "Tracking starts with new members"}</h2>
      </div>
      {sorted.map((s) => {
        const [label, color] = sourceInfo[s.source] ?? [s.source, "#C9D6CF"];
        return (
          <div key={s.source} className="flex flex-col gap-1.5">
            <div className="flex justify-between text-sm">
              <span className="font-bold">{label}</span>
              <span className="tabular-nums"><strong>{pct(s.n, total)}%</strong> <span className="text-muted">· {s.n}</span></span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-[#F1F4F1]">
              <div className="h-full rounded-full" style={{ width: `${pct(s.n, total)}%`, background: color }} />
            </div>
          </div>
        );
      })}
      <p className="text-xs text-muted">Members who joined before tracking started show as “not tracked yet.”</p>
    </section>
  );
}

function Loop({ loop }: { loop: InsightsData["loop"] }) {
  const steps = [
    { label: "Joined", n: loop.joined, of: "", color: "#7E97A8" },
    { label: "Came back for a 2nd visit", n: loop.secondVisit, of: `${pct(loop.secondVisit, loop.joined)}% of joined`, color: "#8FA89B" },
    { label: "Earned a reward", n: loop.rewarded, of: `${pct(loop.rewarded, loop.secondVisit)}% of those`, color: "#C9A57E" },
    { label: "Came back after the reward", n: loop.backAfterReward, of: `${pct(loop.backAfterReward, loop.rewarded)}% of those`, color: "#C9735F" },
  ];
  const lostAtSecond = loop.joined ? 100 - pct(loop.secondVisit, loop.joined) : 0;

  return (
    <section aria-label="The loyalty loop" className={card}>
      <div>
        <p className={kicker}>The loyalty loop</p>
        <h2 className={title}>Where customers drop off</h2>
      </div>
      {steps.map((s) => (
        <div key={s.label} className="flex flex-col gap-1.5">
          <div className="flex justify-between gap-3 text-sm">
            <span className="font-bold">{s.label}</span>
            <span className="tabular-nums text-ink-soft"><strong className="text-ink">{s.n}</strong>{s.of && ` · ${s.of}`}</span>
          </div>
          <div className="h-5 overflow-hidden rounded-md bg-[#F1F4F1]">
            <div className="h-full rounded-md" style={{ width: `${pct(s.n, loop.joined)}%`, background: s.color }} />
          </div>
        </div>
      ))}
      {loop.joined > 0 && (
        <p className="rounded-xl bg-sand-soft px-3.5 py-3 text-sm font-semibold text-sand-ink">
          {lostAtSecond >= 25
            ? `Biggest leak: ${lostAtSecond}% never come back for a second visit. A small “2nd visit bonus” deal usually helps.`
            : "Most new members come back for a second visit. The card is doing its job."}
        </p>
      )}
    </section>
  );
}

function RewardHealth({ rewards: r, stall }: { rewards: InsightsData["rewards"]; stall: InsightsData["stall"] }) {
  const fullTotal = r.redeemed + r.fullWaiting;
  const tiles = [
    { label: "Stamps out there", value: r.stampsOut.toLocaleString("en-US"), note: `About ${Math.round(r.stampsOut / r.needed)} rewards your customers are working toward.` },
    { label: "Full cards redeemed", value: `${pct(r.redeemed, fullTotal)}%`, note: `${r.fullWaiting} full card${r.fullWaiting === 1 ? " is" : "s are"} waiting. A reminder could bring them in.` },
    { label: "Time to first reward", value: r.avgDaysToFirst === null ? "—" : `${r.avgDaysToFirst} days`, note: "From joining to their first free reward." },
    { label: "Back after a reward", value: r.redeemedOld ? `${pct(r.cameBackAfter, r.redeemedOld)}%` : "—", note: "Visited again after redeeming (rewards older than 2 weeks)." },
  ];
  const counts = Array.from({ length: r.needed }, (_, i) => stall.find((s) => s.stamps === i)?.n ?? 0);
  const max = Math.max(...counts, 1);
  const almost = counts.slice(-2).reduce((a, n) => a + n, 0);

  return (
    <section id="rewards" aria-label="Reward health" className={card}>
      <div>
        <p className={kicker}>Reward health</p>
        <h2 className={title}>Is your stamp card working for you?</h2>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {tiles.map((t) => (
          <div key={t.label} className="flex flex-col gap-1.5 rounded-[14px] bg-paper px-4 py-3">
            <span className="text-[13px] font-semibold text-muted">{t.label}</span>
            <span className="text-xl font-extrabold tracking-tight tabular-nums">{t.value}</span>
            <span className="text-[13px] leading-snug text-ink-soft">{t.note}</span>
          </div>
        ))}
      </div>
      <div className="flex flex-col gap-2">
        <p className="text-[13px] font-bold">Where cards stall</p>
        <div className="flex h-16 items-end gap-1.5 border-b border-line pb-0.5">
          {counts.map((n, i) => (
            <span
              key={i}
              title={`${n} cards at ${i} stamps`}
              className={`flex-1 rounded-t-md ${i >= r.needed - 2 ? "bg-coral" : "bg-[#C9D6CF]"}`}
              style={{ height: `${(n / max) * 100}%` }}
            />
          ))}
        </div>
        <div className="flex gap-1.5 text-xs font-semibold text-muted">
          {counts.map((_, i) => <span key={i} className="flex-1 text-center">{i}</span>)}
        </div>
        {almost > 0 && (
          <p className="rounded-xl bg-rose-soft px-3.5 py-3 text-sm font-semibold text-rose-ink">
            {almost} card{almost === 1 ? " is" : "s are"} 1 or 2 stamps from a reward. An “almost there” nudge is the easiest visit you’ll get.
          </p>
        )}
      </div>
    </section>
  );
}

function Cohorts({ cohorts, today }: { cohorts: InsightsData["cohorts"]; today: string }) {
  const now = new Date(`${today}T23:59:59Z`).getTime(); // end of today, from the shop clock
  return (
    <section aria-label="Retention by signup week" className={card}>
      <div>
        <p className={kicker}>Retention</p>
        <h2 className={title}>Do new members stick?</h2>
        <p className="mt-1 text-sm text-muted">Each row is a signup week. Cells show how many of them came in that many weeks later.</p>
      </div>
      {cohorts.length === 0 ? (
        <p className="py-4 text-sm text-muted">No signups in the last 7 weeks yet.</p>
      ) : (
        <div className="grid grid-cols-[64px_repeat(7,minmax(0,1fr))] gap-[3px] text-[11px] font-semibold text-muted">
          <span />
          {Array.from({ length: 7 }, (_, k) => <span key={k} className="text-center">W{k}</span>)}
          {cohorts.map((c) => (
            <Row key={c.week} c={c} now={now} />
          ))}
        </div>
      )}
    </section>
  );
}

function Row({ c, now }: { c: InsightsData["cohorts"][number]; now: number }) {
  const start = new Date(`${c.week}T12:00:00Z`);
  return (
    <>
      <span className="flex items-center">{start.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })}</span>
      {Array.from({ length: 7 }, (_, k) => {
        const future = start.getTime() + k * 7 * 86400000 > now; // that week hasn't happened yet
        const v = pct(c.active[String(k)] ?? 0, c.size);
        const lvl = Math.min(5, Math.floor(v / 18));
        return future ? (
          <span key={k} />
        ) : (
          <span
            key={k}
            title={`${v}% of the ${c.size} who joined came in week ${k}`}
            className="flex h-5 items-center justify-center rounded text-[10px] font-bold"
            style={{ background: SCALE[lvl], color: lvl >= 4 ? "#fff" : "#1E2B2A" }}
          >
            {v}%
          </span>
        );
      })}
    </>
  );
}

function Forecast({ week, today }: { week: InsightsData["week"]; today: number }) {
  const days = Array.from({ length: 7 }, (_, i) => ((today + i) % 7) + 1); // tomorrow onward
  const rows = days.map((dow) => week.find((w) => w.dow === dow) ?? { dow, avg: 0, low: 0, high: 0 });
  const max = Math.max(...rows.map((r) => r.high), 1);
  const busiest = rows.reduce((a, b) => (b.avg > a.avg ? b : a), rows[0]);

  return (
    <section aria-label="Next 7 days" className={card}>
      <div>
        <p className={kicker}>Forecast</p>
        <h2 className={title}>Next 7 days</h2>
        <p className="mt-1 text-sm text-muted">
          {busiest.avg > 0 ? `Plan staff and stock. ${DAYS[busiest.dow - 1]} should be your busiest day.` : "Builds once you have a few weeks of visits."}
        </p>
      </div>
      <div className="flex h-[110px] items-end gap-3.5 border-b border-line pb-0.5">
        {rows.map((r) => (
          <div key={r.dow} title={`${DAYS[r.dow - 1]}: about ${Math.round(r.avg)} visits (${r.low} to ${r.high})`} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
            <span className="text-[13px] font-bold tabular-nums">{Math.round(r.avg)}</span>
            {/* light bar = the range seen, dark bar = the usual */}
            <div className="relative w-full rounded-t-lg bg-[#F1F4F1]" style={{ height: `${(r.high / max) * 85}%` }}>
              <div
                className={`absolute inset-x-0 bottom-0 rounded-t-lg ${r.dow === busiest.dow ? "bg-coral" : r.dow >= 6 ? "bg-sage" : "bg-[#C9D6CF]"}`}
                style={{ height: `${r.high ? (r.avg / r.high) * 100 : 0}%` }}
              />
            </div>
          </div>
        ))}
      </div>
      <div className="flex gap-3.5 text-xs font-semibold text-muted">
        {rows.map((r) => <span key={r.dow} className="flex-1 text-center">{DAYS[r.dow - 1]}</span>)}
      </div>
    </section>
  );
}

// the middle gap: walk the sorted days until we pass half the visits
function medianGap(gaps: InsightsData["gaps"], total: number) {
  let seen = 0;
  for (const g of gaps.slice().sort((a, b) => a.days - b.days)) {
    seen += g.n;
    if (seen >= total / 2) return g.days;
  }
  return null;
}

const BUCKETS: [string, number, number][] = [["1", 0, 1], ["2–3", 2, 3], ["4–5", 4, 5], ["6–7", 6, 7], ["8–10", 8, 10], ["11–14", 11, 14], ["15–21", 15, 21], ["22+", 22, 99]];

function Rhythm({ gaps }: { gaps: InsightsData["gaps"] }) {
  const total = gaps.reduce((a, g) => a + g.n, 0);
  const counts = BUCKETS.map(([label, lo, hi]) => ({ label, n: gaps.filter((g) => g.days >= lo && g.days <= hi).reduce((a, g) => a + g.n, 0) }));
  const max = Math.max(...counts.map((c) => c.n), 1);
  const median = medianGap(gaps, total);

  return (
    <section aria-label="Visit rhythm" className={card}>
      <div>
        <p className={kicker}>Visit rhythm</p>
        <h2 className={title}>{median === null ? "Not enough repeat visits yet" : `People usually come back within ${Math.max(1, median)} day${median === 1 ? "" : "s"}`}</h2>
        <p className="mt-1 text-sm text-muted">Days between one visit and the next</p>
      </div>
      <div className="flex h-20 items-end gap-1.5 border-b border-line pb-0.5">
        {counts.map((c, i) => (
          <span key={c.label} title={`${pct(c.n, total)}% of return visits after ${c.label} days`} className={`flex-1 rounded-t-md ${i >= 6 ? "bg-sand" : "bg-blue"}`} style={{ height: `${(c.n / max) * 100}%` }} />
        ))}
      </div>
      <div className="flex gap-1.5 text-xs font-semibold text-muted">
        {counts.map((c) => <span key={c.label} className="flex-1 text-center">{c.label}</span>)}
      </div>
      <p className="text-sm text-ink-soft">Anyone past <strong className="text-ink">twice their usual gap</strong> shows up in Drifting away.</p>
    </section>
  );
}

function Heatmap({ heat }: { heat: InsightsData["heat"] }) {
  const hoursSeen = heat.map((h) => h.hour);
  const start = hoursSeen.length ? Math.min(...hoursSeen) : 7;
  const end = hoursSeen.length ? Math.max(...hoursSeen) : 20;
  const hours = Array.from({ length: end - start + 1 }, (_, i) => start + i);
  const cell = (dow: number, hour: number) => heat.find((h) => h.dow === dow && h.hour === hour)?.n ?? 0;
  const max = Math.max(...heat.map((h) => h.n), 1);
  const busiest = heat.reduce((a, b) => (b.n > a.n ? b : a), heat[0] ?? { dow: 1, hour: 9, n: 0 });

  return (
    <section aria-label="Busy hours" className={card}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className={kicker}>Busy hours</p>
          <h2 className={title}>{busiest.n ? `Your rush is ${DAYS[busiest.dow - 1]} around ${hourLabel(busiest.hour)}` : "No visits in the last 30 days"}</h2>
          <p className="mt-1 text-sm text-muted">Visits by day and hour, last 30 days</p>
        </div>
        <a href="#plan" className="rounded-full border border-[#D5D9D2] px-4 py-2.5 text-sm font-bold hover:border-ink">Fill a quiet slot with a deal</a>
      </div>
      <div className="overflow-x-auto">
        <div className="grid min-w-[560px] gap-1 text-[11px] font-semibold text-muted" style={{ gridTemplateColumns: `40px repeat(${hours.length}, minmax(0, 1fr))` }}>
          <span />
          {hours.map((h, i) => <span key={h} className="text-center">{i % 2 ? "" : hourShort(h)}</span>)}
          {DAYS.map((d, di) => (
            <Fragmentish key={d} label={d}>
              {hours.map((h) => {
                const n = cell(di + 1, h);
                return (
                  <span
                    key={h}
                    title={`${d} ${hourLabel(h)} · ${n} visits`}
                    className="h-5 rounded-[4px] hover:outline-2 hover:outline-ink"
                    style={{ background: SCALE[Math.min(5, Math.floor((n / max) * 5.99))] }}
                  />
                );
              })}
            </Fragmentish>
          ))}
        </div>
      </div>
    </section>
  );
}

// a row label plus its cells, flat inside the grid
function Fragmentish({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <>
      <span className="flex items-center">{label}</span>
      {children}
    </>
  );
}
