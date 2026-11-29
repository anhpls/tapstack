"use client";

import Link from "next/link";
import { useNow } from "@/lib/use-now";
import type { FeedItem } from "@/lib/feed";
import { describeFeedItem as describe } from "@/lib/describe-feed";

export function LiveActivity({ items, seeAll }: { items: FeedItem[]; seeAll?: string }) {
  const now = useNow();

  // "just now", "12s ago", "3 min ago"...
  const ago = (iso: string) => {
    if (now === null) return "";
    const s = Math.max(0, now - Math.floor(new Date(iso).getTime() / 1000));
    if (s < 10) return "Just now";
    if (s < 60) return `${s}s ago`;
    if (s < 3600) return `${Math.floor(s / 60)} min ago`;
    if (s < 86400) return `${Math.floor(s / 3600)} hr ago`;
    return `${Math.floor(s / 86400)}d ago`;
  };

  return (
    <section aria-label="Live activity" className="flex flex-col rounded-[18px] border border-line bg-white px-6 py-5">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h2 className="text-xl font-bold tracking-tight">Live activity</h2>
          <span className="flex items-center gap-2 rounded-full bg-sage-soft px-2.5 py-1 text-xs font-bold text-sage-ink">
            {/* ping = tailwind's built in pulse ring */}
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-sage-ink opacity-50 motion-reduce:hidden" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-sage-ink" />
            </span>
            Live
          </span>
        </div>
        <p className="text-[13px] text-muted">Updates the moment your counter stamps, redeems or someone joins</p>
      </div>

      {items.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted">
          Nothing yet this week. Stamps and new members show up here as they happen.
        </p>
      ) : (
        <ul>
          {items.map((item) => {
            const d = describe(item);
            const Icon = d.icon;
            return (
              // new ids mount fresh, so only brand new rows play the rise animation
              <li key={item.id} className="flex animate-rise items-center gap-3.5 border-t border-line-soft py-3">
                <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] ${d.tint}`}>
                  <Icon className={`h-[17px] w-[17px] ${d.ink}`} strokeWidth={2.2} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] font-semibold">
                    {d.text} <span className="font-mono text-muted">{item.member_number}</span>
                  </p>
                  <p className="text-xs text-muted">{d.detail}</p>
                </div>
                <span className="whitespace-nowrap text-[13px] text-muted tabular-nums">{ago(item.happened_at)}</span>
              </li>
            );
          })}
        </ul>
      )}

      {seeAll && items.length > 0 && (
        <Link href={seeAll} className="mt-2 self-start rounded-full border border-[#D5D9D2] px-4 py-2.5 text-sm font-bold hover:border-ink">
          See all activity
        </Link>
      )}
    </section>
  );
}
