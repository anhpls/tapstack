import { Suspense } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { getProgramKind } from "@/lib/data/program";
import { getNightShift } from "@/lib/data/night-shift";
import { ShiftNotes } from "@/components/night-shift/shift-notes";
import { IdeaList } from "@/components/night-shift/idea-list";
import { getCurrentShop } from "@/lib/auth";
import { getOverviewStats, RANGES, type Range } from "@/lib/data/stats";
import { getAttention } from "@/lib/data/attention";
import { NeedsAttention } from "@/components/overview/needs-attention";
import { getFeed } from "@/lib/data/feed";
import { LiveActivity } from "@/components/overview/live-activity";
import { LiveUpdates } from "@/components/layout/live-updates";
import { TodayChart } from "@/components/overview/today-chart";
import { AskShop } from "@/components/overview/ask-shop";
import { DealBoard } from "@/components/insights/deal-board";
import { DriftList } from "@/components/insights/drift-list";
import { getDeals, getDrift, getTodayVsTypical } from "@/lib/data/analytics";
import { shopClock } from "@/lib/utils/tz";

type Kpi = {
  label: string;
  dot: string;
  value: string;
  delta: string;
  tone: "up" | "down" | "flat";
};

// "+12%", "+3", "up from 41%"... and which color it gets
function change(
  value: number,
  before: number,
  kind: "pct" | "count" | "pts",
): Pick<Kpi, "delta" | "tone"> {
  const diff = value - before;
  const tone = diff > 0 ? "up" : diff < 0 ? "down" : "flat";
  const sign = diff > 0 ? "+" : diff < 0 ? "−" : "";
  if (kind === "pct") {
    if (before === 0)
      return {
        delta: value ? "New" : "No change",
        tone: value ? "up" : "flat",
      }; // can't do % of 0
    return {
      delta: `${sign}${Math.abs(Math.round((diff / before) * 100))}%`,
      tone,
    };
  }
  if (kind === "pts") {
    // rates read better as "up from 41%" than "+5 pts" (and pts sounds like reward points)
    if (diff === 0) return { delta: "No change", tone };
    return { delta: `${diff > 0 ? "Up" : "Down"} from ${before}%`, tone };
  }
  if (diff === 0) return { delta: "No change", tone };
  return { delta: `${sign}${Math.abs(diff)}`, tone };
}

const toneClass = {
  up: "text-sage-ink",
  down: "text-rose-ink",
  flat: "text-muted",
};

export default function OverviewPage({ searchParams }: PageProps<"/business">) {
  return (
    <Suspense fallback={null}>
      <Overview searchParams={searchParams} />
    </Suspense>
  );
}

async function Overview({
  searchParams,
}: {
  searchParams: PageProps<"/business">["searchParams"];
}) {
  const sp = await searchParams;
  const asked = Number(sp.range);
  const days: Range = RANGES.includes(asked as Range) ? (asked as Range) : 30; // anything weird = 30

  const shop = await getCurrentShop();
  // everything at once, none of these depend on each other
  const [s, attention, feed, hours, deals, drift, kind, night] = await Promise.all([
    getOverviewStats(shop.id, days),
    getAttention(shop.id),
    getFeed(shop.id, { limit: 5 }), // just a peek, the activity page has the rest
    getTodayVsTypical(shop.id, shop.timezone),
    getDeals(shop.id),
    getDrift(shop.id),
    getProgramKind(shop.id),
    getNightShift(shop.id),
  ]);

  const kpis: Kpi[] = [
    {
      label: "Visits",
      dot: "bg-sage",
      value: s.visits.value.toLocaleString("en-US"),
      ...change(s.visits.value, s.visits.before, "pct"),
    },
    {
      label: "New members",
      dot: "bg-blue",
      value: String(s.newMembers.value),
      ...change(s.newMembers.value, s.newMembers.before, "count"),
    },
    {
      label: "Rewards redeemed",
      dot: "bg-coral",
      value: String(s.rewards.value),
      ...change(s.rewards.value, s.rewards.before, "count"),
    },
    {
      label: "Came back",
      dot: "bg-sand",
      value: `${s.cameBack.value}%`,
      ...change(s.cameBack.value, s.cameBack.before, "pts"),
    },
  ];

  const today = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
    timeZone: shop.timezone,
  });

  return (
    <div className="flex max-w-[1600px] flex-col gap-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-muted">{today}</p>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight">Overview</h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* range switch, just links so it lives in the url */}
          <div
            role="tablist"
            aria-label="Time range"
            className="flex rounded-full border border-line bg-white p-1"
          >
            {RANGES.map((r) => (
              <Link
                key={r}
                href={`/business?range=${r}`}
                scroll={false}
                role="tab"
                aria-selected={r === days}
                className={`rounded-full px-4 py-2 text-sm font-bold transition-colors ${r === days ? "bg-ink text-white" : "text-muted hover:text-ink"}`}
              >
                {r}D
              </Link>
            ))}
          </div>
          <Link
            href="/business/counter"
            className="flex h-11 items-center gap-2 rounded-full bg-ink px-5 text-[15px] font-bold text-white transition-colors hover:bg-[#46574F]"
          >
            <Plus className="h-[18px] w-[18px]" strokeWidth={2.2} />
            Give stamps
          </Link>
        </div>
      </header>

      {/* night shift: this morning's notes and anything waiting for an OK */}
      {night.runs[0] && (
        <ShiftNotes run={night.runs[0]} mode={night.settings.mode} enabled={night.settings.enabled} tz={shop.timezone} />
      )}
      {night.ideas.some((i) => i.status === "pending") && (
        <IdeaList ideas={night.ideas.filter((i) => i.status === "pending")} canDecide={shop.role !== "staff"} />
      )}

      <NeedsAttention {...attention} />
      {/* realtime: refreshes this page when the counter does something */}
      <LiveUpdates />

      <TodayChart rows={hours} now={shopClock(new Date(), shop.timezone).hour} />

      <section
        aria-label="Key numbers"
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        {kpis.map((k) => (
          <div
            key={k.label}
            className="flex flex-col gap-2 rounded-2xl border border-line bg-white px-5 py-4"
          >
            <p className="flex items-center gap-2 text-sm font-semibold text-muted">
              <span className={`h-2 w-2 rounded-full ${k.dot}`} />
              {k.label}
            </p>
            <p className="text-2xl font-bold tracking-tight tabular-nums">
              {k.value}
            </p>
            <p className={`text-[13px] font-bold ${toneClass[k.tone]}`}>
              {k.delta}{" "}
              <span className="font-medium text-muted">
                vs previous {days} days
              </span>
            </p>
          </div>
        ))}
      </section>

      <LiveActivity items={feed} seeAll="/business/activity" points={kind.points} />

      <AskShop />

      <div className="grid items-start gap-4 lg:grid-cols-[3fr_2fr]">
        <DealBoard deals={deals} compact tz={shop.timezone} points={kind.points} />
        <DriftList items={drift} limit={3} seeAll="/business/insights#drift" />
      </div>
    </div>
  );
}
