import Link from "next/link";
import type { DriftRow } from "@/lib/data/analytics";

// regulars who are way past their usual gap, most overdue first
export function DriftList({ items, limit, seeAll }: { items: DriftRow[]; limit?: number; seeAll?: string }) {
  const shown = limit ? items.slice(0, limit) : items;

  return (
    <section id="drift" aria-label="Regulars drifting away" className="flex flex-col gap-3 rounded-[18px] border border-line bg-white px-5 py-4">
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-muted">Drifting away</p>
        <h2 className="mt-1 text-base font-bold tracking-tight">
          {items.length ? `${items.length} regular${items.length === 1 ? " is" : "s are"} overdue` : "Your regulars are on track"}
        </h2>
      </div>

      {shown.length === 0 ? (
        <p className="py-4 text-sm text-muted">Nobody with 3+ visits is past twice their usual gap. Nice.</p>
      ) : (
        <ul>
          {shown.map((d) => (
            <li key={d.member_number} className="flex flex-col gap-2 border-t border-line-soft py-3">
              <div className="flex items-baseline justify-between gap-3">
                <span className="font-mono text-sm font-semibold">{d.member_number}</span>
                <span className="text-[13px] font-bold text-rose-ink">{d.overdue.toFixed(1)}x their usual gap</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-sand-soft">
                {/* full bar = 5x overdue or more */}
                <div className="h-full rounded-full bg-coral" style={{ width: `${Math.min(100, (d.overdue / 5) * 100)}%` }} />
              </div>
              <p className="text-[13px] text-muted">{d.why}</p>
            </li>
          ))}
        </ul>
      )}

      {seeAll && items.length > shown.length && (
        <Link href={seeAll} className="self-start rounded-full border border-[#D5D9D2] px-4 py-2.5 text-sm font-bold hover:border-ink">
          See all {items.length}
        </Link>
      )}
    </section>
  );
}
