"use client";

import Link from "next/link";
import { Gift, ScanLine } from "lucide-react";
import type { Attention } from "@/lib/attention";
import { useSyncExternalStore } from "react";

const REWARD_WINDOW = 5 * 60; // reward codes last 5 min
const TRANSFER_WINDOW = 10 * 60; // paper card codes last 10 min

// a ticking clock as an "external store": the browser re-renders us once a second
function subscribeToClock(onTick: () => void) {
  const t = setInterval(onTick, 1000);
  return () => clearInterval(t);
}

// whole seconds, so the value only changes once a second (react needs it stable between ticks)
const nowInSeconds = () => Math.floor(Date.now() / 1000);

// on the server there's no clock yet, so null (same as before: no countdown text until loaded)
const noClockOnServer = () => null;

export function NeedsAttention({ rewards, transfers }: Attention) {
  // null until mounted, so server and browser don't disagree about the time
  const now = useSyncExternalStore(
    subscribeToClock,
    nowInSeconds,
    noClockOnServer,
  );

  const left = (iso: string) =>
    now === null
      ? null
      : Math.max(0, Math.floor(new Date(iso).getTime() / 1000) - now);
  // drop anything that expired while the page was open
  const liveRewards = rewards.filter((r) => left(r.expiresAt) !== 0);
  const liveTransfers = transfers.filter((t) => left(t.expiresAt) !== 0);
  if (!liveRewards.length && !liveTransfers.length) return null;

  return (
    <section aria-label="Needs attention" className="flex flex-wrap gap-3">
      {liveRewards.map((r) => (
        <Card
          key={r.id}
          icon={<Gift className="h-4.5 w-4.5 text-rose-ink" />}
          tint="bg-rose-soft"
          title="Reward waiting"
          code={r.code}
          sub={`${r.member} · ${r.reward}`}
          secondsLeft={left(r.expiresAt)}
          windowSecs={REWARD_WINDOW}
          href={`/business/counter?member=${encodeURIComponent(r.member)}`}
          action="Redeem"
        />
      ))}
      {liveTransfers.map((t) => (
        <Card
          key={t.id}
          icon={<ScanLine className="h-4.5 w-4.5 text-blue-ink" />}
          tint="bg-blue-soft"
          title="Paper card to verify"
          code={t.code}
          sub={`Claims ${t.claimed} stamps · check their card`}
          secondsLeft={left(t.expiresAt)}
          windowSecs={TRANSFER_WINDOW}
          href={`/business/counter?transfer=${t.code}`}
          action="Verify"
        />
      ))}
    </section>
  );
}

function Card(p: {
  icon: React.ReactNode;
  tint: string;
  title: string;
  code: string;
  sub: string;
  secondsLeft: number | null;
  windowSecs: number;
  href: string;
  action: string;
}) {
  const s = p.secondsLeft;
  const low = s !== null && s < 60; // last minute turns coral
  const label =
    s === null
      ? ""
      : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  const pct = s === null ? 100 : Math.min(100, (s / p.windowSecs) * 100);

  return (
    <div className="flex min-w-60 flex-1 flex-col gap-2.5 rounded-2xl border border-line bg-white px-4 py-3.5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] ${p.tint}`}
          >
            {p.icon}
          </span>
          <div>
            <p className="text-[15px] font-bold">
              {p.title} ·{" "}
              <span className="font-mono tracking-wider">{p.code}</span>
            </p>
            <p className="text-[13px] text-muted">{p.sub}</p>
          </div>
        </div>
        <span
          className={`font-mono text-sm font-semibold tabular-nums ${low ? "text-rose-ink" : "text-ink"}`}
        >
          {label}
        </span>
      </div>
      <div className="h-1 overflow-hidden rounded-full bg-[#EEF1EE]">
        <div
          className={`h-full rounded-full transition-[width] duration-1000 ease-linear ${low ? "bg-coral" : "bg-sage"}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <Link
        href={p.href}
        className="self-start rounded-full border border-[#D5D9D2] px-3.5 py-2 text-[13px] font-bold hover:border-ink"
      >
        {p.action}
      </Link>
    </div>
  );
}
