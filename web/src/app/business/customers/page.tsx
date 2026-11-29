import { Suspense } from "react";
import Link from "next/link";
import { Download, X, Plus, Gift, Wrench, Cake } from "lucide-react";
import { getShopBirthdays } from "@/lib/data/birthdays";
import { getCurrentShop } from "@/lib/auth";
import { getCustomers, getMemberDetail, type Customer, type Status } from "@/lib/data/customers";
import { createClient } from "@/lib/supabase/server";
import { hourLabel } from "@/lib/utils/tz";
import { CustomerSearch } from "@/components/customers/customer-search";
import { MemberActions } from "@/components/customers/member-actions";
import { MemberProfileForm } from "@/components/customers/member-profile-form";

// chip colors + the "what to do about them" line for each group
const groups: { key: string; status: Status; label: string; tip: string; chip: string; dot: string }[] = [
  { key: "regulars", status: "Regular", label: "Regulars", tip: "Coming in on rhythm", chip: "bg-blue-soft text-blue-ink", dot: "bg-blue-ink" },
  { key: "reward-ready", status: "Reward ready", label: "Reward ready", tip: "Remind them it's waiting", chip: "bg-rose-soft text-rose-ink", dot: "bg-coral" },
  { key: "new", status: "New", label: "New", tip: "Win the 2nd visit", chip: "bg-sage-soft text-sage-ink", dot: "bg-sage" },
  { key: "slipping", status: "Slipping away", label: "Slipping away", tip: "Send a come back deal", chip: "bg-sand-soft text-sand-ink", dot: "bg-sand" },
  { key: "lapsed", status: "Lapsed", label: "Lapsed", tip: "45+ days quiet", chip: "bg-[#EEEDE8] text-muted", dot: "bg-[#C9D6CF]" },
];
const chipFor = (s: Status) => groups.find((g) => g.status === s)!.chip;

// sortable columns: url key -> label, how to sort
const columns: { key: string; label: string; right?: boolean; value: (c: Customer) => number | string }[] = [
  { key: "member", label: "Member", value: (c) => c.member_number },
  { key: "status", label: "Status", value: (c) => c.status },
  { key: "visits", label: "Visits", right: true, value: (c) => c.visits },
  { key: "gap", label: "Usual gap", right: true, value: (c) => c.avg_gap_days ?? 9999 },
  { key: "last", label: "Last visit", value: (c) => c.daysAway },
  { key: "card", label: "Card", value: (c) => c.balance },
  { key: "rewards", label: "Rewards", right: true, value: (c) => c.rewards },
  { key: "via", label: "Joined via", value: (c) => c.joinedVia },
];

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

export default function CustomersPage({ searchParams }: PageProps<"/business/customers">) {
  return (
    <Suspense fallback={null}>
      <Customers searchParams={searchParams} />
    </Suspense>
  );
}

async function Customers({ searchParams }: { searchParams: PageProps<"/business/customers">["searchParams"] }) {
  const sp = await searchParams;
  const str = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const group = groups.find((g) => g.key === str("status"));
  const q = str("q").trim().toLowerCase();
  const sortKey = columns.some((c) => c.key === str("sort")) ? str("sort") : "last";
  const dir = str("dir") === "desc" ? -1 : 1;
  const open = str("member");

  const shop = await getCurrentShop();
  const supabase = await createClient();
  const [{ needed, customers }, { data: look }] = await Promise.all([
    getCustomers(shop.id),
    supabase.from("shops").select("color_hex").eq("id", shop.id).single(),
  ]);

  // search covers member number, tags and notes
  const matches = (c: Customer) =>
    !q || c.member_number.toLowerCase().includes(q) || c.tags.some((t) => t.toLowerCase().includes(q)) || (c.note ?? "").toLowerCase().includes(q);
  const col = columns.find((c) => c.key === sortKey)!;
  const shown = customers
    .filter((c) => (!group || c.status === group.status) && matches(c))
    .sort((a, b) => {
      const x = col.value(a), y = col.value(b);
      return (x > y ? 1 : x < y ? -1 : 0) * dir;
    });
  const thisWeek = customers.filter((c) => c.daysAway <= 7).length;

  // keep the other params when changing one
  const href = (next: Record<string, string | null>) => {
    const p = new URLSearchParams();
    const merged = { status: group?.key ?? null, q: q || null, sort: sortKey === "last" ? null : sortKey, dir: dir === -1 ? "desc" : null, member: open || null, ...next };
    for (const [k, v] of Object.entries(merged)) if (v) p.set(k, v);
    return `/business/customers${p.size ? `?${p}` : ""}`;
  };

  const selected = open ? customers.find((c) => c.member_number === open) : undefined;

  return (
    <div className="flex max-w-[1600px] flex-col gap-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[13px] font-semibold text-muted">
            {customers.length} members · {thisWeek} visited this week
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight">Customers</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <CustomerSearch placeholder="Member number, tag or note" />
          <a href="/business/customers/export" className="flex h-10 items-center gap-2 rounded-full border border-[#D5D9D2] bg-white px-3.5 text-[13px] font-bold hover:border-ink">
            <Download className="h-4 w-4" />
            Export CSV
          </a>
        </div>
      </header>

      {/* group cards double as filters */}
      <section aria-label="Groups" className="grid grid-cols-[repeat(auto-fit,minmax(170px,1fr))] gap-2.5">
        {groups.map((g) => {
          const on = group?.key === g.key;
          const n = customers.filter((c) => c.status === g.status).length;
          return (
            <Link
              key={g.key}
              href={href({ status: on ? null : g.key, member: null })}
              scroll={false}
              className={`flex flex-col gap-1 rounded-[14px] border px-3.5 py-3 ${on ? "border-ink bg-ink text-white" : "border-line bg-white hover:border-ink"}`}
            >
              <span className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-[13px] font-bold">
                  <span className={`h-2.5 w-2.5 rounded-[3px] ${g.dot}`} />
                  {g.label}
                </span>
                <span className="text-lg font-extrabold tabular-nums">{n}</span>
              </span>
              <span className={`text-[11px] ${on ? "text-[#C9D6CF]" : "text-muted"}`}>{g.tip}</span>
            </Link>
          );
        })}
      </section>

      <section aria-label="Members" className="overflow-x-auto rounded-2xl border border-line bg-white">
        <table className="w-full min-w-[900px] text-[13px]">
          <thead>
            <tr className="text-left text-[11px] uppercase tracking-wide text-muted">
              {columns.map((c) => {
                const on = c.key === sortKey;
                return (
                  <th key={c.key} scope="col" className={`whitespace-nowrap px-3.5 py-3 font-bold ${c.right ? "text-right" : ""}`}>
                    <Link href={href({ sort: c.key, dir: on && dir === 1 ? "desc" : null })} scroll={false} className={on ? "text-ink" : "hover:text-ink"}>
                      {c.label}
                      {on ? (dir === 1 ? " ↑" : " ↓") : ""}
                    </Link>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {shown.map((c) => {
              const pct = Math.min(100, (c.balance / needed) * 100);
              const isOpen = c.member_number === open;
              return (
                <tr key={c.membership_id} className={`border-t border-line-soft ${isOpen ? "bg-[#F3F6F3]" : "hover:bg-[#F9F8F5]"}`}>
                  {/* the whole member cell is the link that opens the profile */}
                  <td className="px-3.5 py-2.5">
                    <Link href={href({ member: c.member_number })} scroll={false} className="flex flex-col gap-0.5">
                      <span className="font-mono font-semibold underline decoration-[#D5D9D2] underline-offset-[3px]">{c.member_number}</span>
                      {c.tags.length > 0 && <span className="text-[11px] text-muted">{c.tags.join(" · ")}</span>}
                    </Link>
                  </td>
                  <td className="px-3.5 py-2.5">
                    <span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-bold ${chipFor(c.status)}`}>{c.status}</span>
                  </td>
                  <td className="px-3.5 py-2.5 text-right font-bold tabular-nums">{c.visits}</td>
                  <td className="px-3.5 py-2.5 text-right tabular-nums text-ink-soft">{c.avg_gap_days ? `every ${Math.round(c.avg_gap_days)}d` : "—"}</td>
                  <td className="whitespace-nowrap px-3.5 py-2.5 text-ink-soft">{c.lastLabel}</td>
                  <td className="px-3.5 py-2.5">
                    <div className="flex items-center gap-2">
                      <div className="h-1.5 w-[90px] overflow-hidden rounded-full bg-[#EEF1EE]">
                        <div className={`h-full rounded-full ${c.balance >= needed ? "bg-coral" : "bg-blue"}`} style={{ width: `${pct}%` }} />
                      </div>
                      <span className="text-xs font-bold">{c.balance}/{needed}</span>
                    </div>
                  </td>
                  <td className="px-3.5 py-2.5 text-right font-bold">{c.rewards}</td>
                  <td className="whitespace-nowrap px-3.5 py-2.5 text-ink-soft">{c.joinedVia}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {shown.length === 0 && <p className="px-6 py-10 text-center text-sm text-muted">No one matches that yet.</p>}
      </section>

      {selected && (
        <Suspense fallback={null}>
          <Profile c={selected} needed={needed} color={look?.color_hex ?? "#E9C9B4"} tz={shop.timezone} canFix={shop.role !== "staff"} closeHref={href({ member: null })} shopId={shop.id} />
        </Suspense>
      )}
    </div>
  );
}

// the slide-in panel for one customer
async function Profile({ c, needed, color, tz, canFix, closeHref, shopId }: { c: Customer; needed: number; color: string; tz: string; canFix: boolean; closeHref: string; shopId: string }) {
  const [d, birthdays] = await Promise.all([getMemberDetail(c.membership_id, tz), getShopBirthdays(shopId)]);
  // the db only says whether it's their birthday week, never the date
  const birthdayWeek = birthdays.thisWeek.includes(c.membership_id);
  const joined = c.joined_at ? new Date(c.joined_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: tz }) : "—";
  const toGo = needed - c.balance;
  const maxWeek = Math.max(...d.weeks, 1);
  const dark = isDark(color);

  const stats = [
    { label: "Lifetime visits", value: String(c.visits), note: `${c.rewards} reward${c.rewards === 1 ? "" : "s"} earned` },
    { label: "Usual gap", value: c.avg_gap_days ? `${Math.round(c.avg_gap_days)} days` : "—", note: c.avg_gap_days ? "between visits" : "needs 2+ visits" },
    { label: "Last visit", value: c.lastLabel, note: c.avg_gap_days && c.daysAway > c.avg_gap_days * 2 ? "well past their usual gap" : "on their normal rhythm" },
    { label: "Stamps per visit", value: d.stampsPerVisit ? String(d.stampsPerVisit) : "—", note: "on average" },
  ];

  return (
    <div className="fixed inset-0 z-30 flex justify-end">
      <Link href={closeHref} scroll={false} aria-label="Close profile" className="flex-1 bg-ink/20" />
      <aside aria-label="Customer profile" className="flex w-[460px] max-w-full animate-rise flex-col gap-5 overflow-y-auto border-l border-line bg-white px-6 py-5 shadow-[-18px_0_40px_rgba(30,43,42,0.10)]">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="flex items-center gap-2.5">
              <span className="font-mono text-xl font-semibold">{c.member_number}</span>
              <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${chipFor(c.status)}`}>{c.status}</span>
              {birthdayWeek && (
                <span className="flex items-center gap-1 rounded-full bg-rose-soft px-2.5 py-1 text-[11px] font-bold text-rose-ink">
                  <Cake className="size-3" strokeWidth={2.4} aria-hidden />
                  Birthday this week
                </span>
              )}
            </p>
            <p className="mt-1 text-xs text-muted">Member since {joined} · {c.joinedVia.toLowerCase()}</p>
          </div>
          <Link href={closeHref} scroll={false} aria-label="Close" className="flex h-9 w-9 items-center justify-center rounded-[10px] hover:bg-hover">
            <X className="h-[18px] w-[18px] text-ink-soft" />
          </Link>
        </div>

        {/* their card, the way they see it */}
        <div className="flex flex-col gap-3.5 rounded-2xl px-[18px] py-4" style={{ background: color, color: dark ? "#fff" : "#1E2B2A" }}>
          <div className="flex justify-between text-sm font-bold">
            <span>Your card</span>
            <span className="tabular-nums">{Math.min(c.balance, needed)}/{needed}</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {Array.from({ length: needed }, (_, i) => (
              <span key={i} className="h-5 w-5 rounded-full" style={{ background: i < c.balance ? (dark ? "#fff" : "#1E2B2A") : dark ? "rgba(255,255,255,.25)" : "rgba(30,43,42,.15)" }} />
            ))}
          </div>
          <span className="text-xs font-semibold">{toGo <= 0 ? "Reward ready" : `${toGo} more for a reward`}</span>
        </div>

        <MemberActions member={c.member_number} ready={c.balance >= needed} canFix={canFix} />

        <div className="grid grid-cols-2 gap-2.5">
          {stats.map((s) => (
            <div key={s.label} className="flex flex-col gap-0.5 rounded-xl bg-paper px-3.5 py-3">
              <span className="text-[11px] font-semibold text-muted">{s.label}</span>
              <span className="text-lg font-extrabold tabular-nums">{s.value}</span>
              <span className="text-[11px] text-muted">{s.note}</span>
            </div>
          ))}
        </div>

        <div className="flex flex-col gap-2">
          <p className="flex justify-between text-xs font-bold">
            <span>Visits by week</span>
            <span className="font-semibold text-muted">last 12 weeks</span>
          </p>
          <div className="flex h-14 items-end gap-1">
            {d.weeks.map((n, i) => (
              <span
                key={i}
                title={`${n} visit${n === 1 ? "" : "s"}`}
                className={`min-h-[3px] flex-1 rounded-t ${i === d.weeks.length - 1 ? "bg-coral" : "bg-sage"}`}
                style={{ height: `${(n / maxWeek) * 100}%` }}
              />
            ))}
          </div>
          <p className="text-xs text-ink-soft">
            {d.habit ? `Usually comes ${DAYS[d.habit.dow - 1]}s around ${hourLabel(d.habit.hour)}.` : "Not enough visits yet to spot a habit."}
          </p>
        </div>

        <MemberProfileForm membershipId={c.membership_id} tags={c.tags} note={c.note ?? ""} />

        <div className="flex flex-col">
          <p className="mb-1 text-xs font-bold">History</p>
          {d.history.length === 0 && <p className="py-3 text-[13px] text-muted">Nothing yet.</p>}
          {d.history.map((h, i) => {
            const look = historyLook(h);
            const Icon = look.icon;
            return (
              <div key={i} className="flex items-center gap-3 border-t border-line-soft py-2">
                <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${look.tint}`}>
                  <Icon className={`h-3.5 w-3.5 ${look.ink}`} strokeWidth={2.4} />
                </span>
                <span className="flex-1 text-[13px] font-semibold">{look.text}</span>
                <span className="whitespace-nowrap text-xs text-muted">
                  {new Date(h.happened_at).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: tz })}
                </span>
              </div>
            );
          })}
        </div>
      </aside>
    </div>
  );
}

// how each history row reads
function historyLook(h: { kind: string; change: number; bonus: number; note: string | null }) {
  if (h.kind === "reward") return { text: `${h.note ?? "Reward"} redeemed`, icon: Gift, tint: "bg-rose-soft", ink: "text-rose-ink" };
  if (h.kind === "adjustment")
    return { text: `Stamps fixed (${h.change > 0 ? "+" : "−"}${Math.abs(h.change)})`, icon: Wrench, tint: "bg-[#EEEDE8]", ink: "text-muted" };
  const base = h.change - h.bonus;
  return {
    text: `${base} stamp${base === 1 ? "" : "s"}${h.bonus ? ` + ${h.bonus} from a deal` : ""}`,
    icon: Plus,
    tint: "bg-sand-soft",
    ink: "text-sand-ink",
  };
}

// light or dark card color? decides the ink on top of it
function isDark(hex: string) {
  const n = parseInt(hex.replace("#", ""), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return 0.299 * r + 0.587 * g + 0.114 * b < 140;
}
