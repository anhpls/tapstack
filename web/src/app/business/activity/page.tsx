import { Suspense } from "react";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { getProgramKind } from "@/lib/data/program";
import { getCurrentShop } from "@/lib/auth";
import { getFeed, type FeedItem } from "@/lib/data/feed";
import { describeFeedItem } from "@/lib/domain/describe-feed";
import { shopClock } from "@/lib/utils/tz";
import { CustomerSearch } from "@/components/customers/customer-search";
import { LiveUpdates } from "@/components/layout/live-updates";

const KINDS = [
  { key: "all", label: "All" },
  { key: "stamp", label: "Stamps" },
  { key: "reward", label: "Rewards" },
  { key: "join", label: "New members" },
  { key: "transfer", label: "Paper cards" },
] as const;
type Kind = (typeof KINDS)[number]["key"];

const RANGE_STEPS = [7, 14, 30, 60, 90]; // "show earlier days" walks through these


export default function ActivityPage({ searchParams }: PageProps<"/business/activity">) {
  return (
    <Suspense fallback={null}>
      <Activity searchParams={searchParams} />
    </Suspense>
  );
}

async function Activity({ searchParams }: { searchParams: PageProps<"/business/activity">["searchParams"] }) {
  const sp = await searchParams;
  const kind: Kind = KINDS.some((k) => k.key === sp.kind) ? (sp.kind as Kind) : "all";
  const q = typeof sp.q === "string" ? sp.q.trim().toLowerCase() : "";
  const askedDays = Number(sp.days);
  const days = RANGE_STEPS.includes(askedDays) ? askedDays : 7;

  const shop = await getCurrentShop();
  const { points } = await getProgramKind(shop.id);
  const items = await getFeed(shop.id, { limit: 1000, days });
  const tz = shop.timezone;
  // yyyy-mm-dd and clock time for an event, in the shop's timezone
  const localDate = (iso: string) => shopClock(new Date(iso), tz).date;
  const time = (iso: string) => new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: tz });
  const clock = shopClock(new Date(), tz);
  const yesterday = shopClock(new Date(new Date(`${clock.date}T12:00:00Z`).getTime() - 86400000), tz).date;

  // counts ignore the filter so the chips always add up
  const matchesSearch = (i: FeedItem) => !q || i.member_number.toLowerCase().includes(q);
  const searched = items.filter(matchesSearch);
  const shown = searched.filter((i) => kind === "all" || i.kind === kind);
  const todays = items.filter((i) => localDate(i.happened_at) === clock.date);

  // group rows by day, newest day first (items already come newest first)
  const groups: { date: string; rows: FeedItem[] }[] = [];
  for (const item of shown) {
    const d = localDate(item.happened_at);
    if (groups.at(-1)?.date !== d) groups.push({ date: d, rows: [] });
    groups.at(-1)!.rows.push(item);
  }
  const dayLabel = (d: string) =>
    d === clock.date
      ? "Today"
      : d === yesterday
        ? "Yesterday"
        : new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric", timeZone: "UTC" });

  const href = (next: { kind?: Kind; days?: number }) => {
    const p = new URLSearchParams();
    const k = next.kind ?? kind;
    const d = next.days ?? days;
    if (k !== "all") p.set("kind", k);
    if (d !== 7) p.set("days", String(d));
    if (q) p.set("q", q);
    return `/business/activity${p.size ? `?${p}` : ""}`;
  };
  const moreDays = RANGE_STEPS.find((d) => d > days);

  const glance = [
    { kind: "stamp", label: "Visits" },
    { kind: "join", label: "New members" },
    { kind: "reward", label: "Rewards" },
    { kind: "transfer", label: "Paper cards" },
  ];

  return (
    <div className="flex max-w-[1600px] flex-col gap-5">
      {/* realtime: new events show up without a refresh */}
      <LiveUpdates />

      <Link href="/business" className="flex items-center gap-1.5 self-start text-sm font-semibold text-ink-soft hover:text-ink">
        <ChevronLeft className="h-4 w-4" />
        Overview
      </Link>

      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Activity</h1>
          <p className="mt-1.5 text-sm text-muted">Everything that happened at your counter, newest first</p>
        </div>
        <CustomerSearch />
      </header>

      <section aria-label="Today so far" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {glance.map((g) => {
          const d = describeFeedItem({ kind: g.kind } as FeedItem, points);
          const Icon = d.icon;
          return (
            <div key={g.kind} className="flex items-center gap-3 rounded-[14px] border border-line bg-white px-4 py-3.5">
              <span className={`flex h-9 w-9 items-center justify-center rounded-[10px] ${d.tint}`}>
                <Icon className={`h-4 w-4 ${d.ink}`} strokeWidth={2.2} />
              </span>
              <div>
                <p className="text-[22px] font-extrabold tabular-nums">{todays.filter((i) => i.kind === g.kind).length}</p>
                <p className="text-xs text-muted">{g.label} today</p>
              </div>
            </div>
          );
        })}
      </section>

      <div role="tablist" aria-label="Filter activity" className="flex flex-wrap gap-2">
        {KINDS.map((k) => {
          const on = k.key === kind;
          const count = searched.filter((i) => k.key === "all" || i.kind === k.key).length;
          return (
            <Link
              key={k.key}
              href={href({ kind: k.key })}
              scroll={false}
              role="tab"
              aria-selected={on}
              className={`flex h-9 items-center gap-2 rounded-full border px-3.5 text-sm font-bold ${on ? "border-ink bg-ink text-white" : "border-line bg-white hover:border-ink"}`}
            >
              {k.label}
              <span className={`rounded-full px-2 py-0.5 text-xs ${on ? "bg-[#46574F] text-white" : "bg-[#EEF1EE] text-ink-soft"}`}>{count}</span>
            </Link>
          );
        })}
      </div>

      <section aria-label="All activity" className="rounded-[18px] border border-line bg-white pb-2.5 pt-1.5">
        {groups.length === 0 ? (
          <p className="px-6 py-10 text-center text-sm text-muted">Nothing matches that in the last {days} days.</p>
        ) : (
          groups.map((g) => (
            <div key={g.date}>
              <div className="flex items-baseline justify-between gap-3 px-6 pb-2 pt-4">
                <h2 className="text-xs font-bold uppercase tracking-wider text-muted">{dayLabel(g.date)}</h2>
                <span className="text-xs text-muted">{g.rows.filter((r) => r.kind === "stamp").length} visits</span>
              </div>
              <ul>
                {g.rows.map((item) => {
                  const d = describeFeedItem(item, points);
                  const Icon = d.icon;
                  return (
                    <li key={item.id} className="flex animate-rise items-center gap-3.5 border-t border-line-soft px-6 py-3 hover:bg-[#F9F8F5]">
                      <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] ${d.tint}`}>
                        <Icon className={`h-4 w-4 ${d.ink}`} strokeWidth={2.2} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold">
                          {d.text}{" "}
                          <Link href={`/business/customers?q=${encodeURIComponent(item.member_number)}`} className="font-mono text-ink-soft underline decoration-[#D5D9D2] underline-offset-[3px] hover:text-ink">
                            {item.member_number}
                          </Link>
                        </p>
                        <p className="text-xs text-muted">{d.detail}</p>
                      </div>
                      <span className="whitespace-nowrap text-[13px] text-ink-soft tabular-nums">{time(item.happened_at)}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))
        )}
      </section>

      {moreDays ? (
        <Link href={href({ days: moreDays })} scroll={false} className="self-center rounded-full border border-[#D5D9D2] bg-white px-5 py-2.5 text-sm font-bold hover:border-ink">
          Show earlier days
        </Link>
      ) : (
        <p className="text-center text-xs text-muted">Showing the last 90 days.</p>
      )}
    </div>
  );
}
