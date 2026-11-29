"use client";

import { useState, type ReactNode } from "react";
import { Tag, Zap } from "lucide-react";

// earn more (boosts) or pay less (offers). just switches which starting points show
export function DealKind({
  boosts,
  offers,
  points,
  initialKind = "boost",
}: {
  boosts: ReactNode;
  offers: ReactNode;
  points: boolean;
  initialKind?: "boost" | "offer"; // opens on offers when coming from a plan or an edit
}) {
  const [kind, setKind] = useState<"boost" | "offer">(initialKind);
  const card = (
    k: "boost" | "offer",
    Icon: typeof Tag,
    name: string,
    sub: string,
    ex: string,
    tint: string,
  ) => (
    <button
      type="button"
      onClick={() => setKind(k)}
      className={`flex gap-3.5 rounded-[18px] border-2 bg-white px-5 py-4 text-left transition hover:-translate-y-px ${kind === k ? "border-ink" : "border-line hover:border-ink"}`}
    >
      <span
        className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${tint}`}
      >
        <Icon className="size-5" />
      </span>
      <span className="flex flex-col gap-0.5">
        <span className="text-base font-extrabold">{name}</span>
        <span className="text-[13px] leading-snug text-muted">{sub}</span>
        <span className="text-xs font-bold text-sage-ink">{ex}</span>
      </span>
    </button>
  );
  return (
    <div className="flex flex-col gap-4">
      <div className="grid max-w-[900px] gap-3.5 sm:grid-cols-2">
        {card(
          "boost",
          Zap,
          "Boost: customers earn more",
          `Extra ${points ? "points" : "stamps"} for a while. Costs nothing up front.`,
          `2x ${points ? "points" : "stamps"} this weekend`,
          "bg-sand-soft text-sand-ink",
        )}
        {card(
          "offer",
          Tag,
          "Offer: customers pay less",
          "A real discount they use at the counter, like a coupon in the app.",
          "Buy 1 Get 1, $20 off, etc",
          "bg-rose-soft text-rose-ink",
        )}
      </div>
      {kind === "boost" ? boosts : offers}
    </div>
  );
}
