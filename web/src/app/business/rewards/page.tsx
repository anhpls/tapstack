import { Suspense } from "react";
import { getCurrentShop } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getCustomers } from "@/lib/customers";
import { getOverviewStats } from "@/lib/stats";
import { getInsights } from "@/lib/analytics";
import { RewardsEditor, type ShopRhythm } from "@/components/rewards-editor";

export default function RewardsPage() {
  return (
    <Suspense fallback={null}>
      <Rewards />
    </Suspense>
  );
}

// middle value of a list (null when empty)
const median = (xs: number[]) => {
  if (!xs.length) return null;
  const s = xs.slice().sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
};

async function Rewards() {
  const shop = await getCurrentShop();
  const supabase = await createClient();
  const [{ data: program }, { data: look }, { customers }, stats, insights] = await Promise.all([
    supabase
      .from("stamp_programs")
      .select("reward, stamps_needed, max_stamps_per_visit, cooldown_minutes, reward_cost, spend_per_visit")
      .eq("shop_id", shop.id)
      .maybeSingle(),
    supabase.from("shops").select("color_hex").eq("id", shop.id).single(),
    getCustomers(shop.id),
    getOverviewStats(shop.id, 30),
    getInsights(shop.id, shop.timezone),
  ]);

  // real rhythms from this shop's customers, with sensible fallbacks for brand new shops
  const gaps = (pick: (s: string) => boolean) => customers.filter((c) => pick(c.status) && c.avg_gap_days).map((c) => Number(c.avg_gap_days));
  const r = insights.rewards;
  const rhythm: ShopRhythm = {
    regularGap: median(gaps((s) => s === "Regular" || s === "Reward ready")) ?? 4,
    casualGap: median(gaps((s) => s !== "Regular" && s !== "Reward ready")) ?? 12,
    stampsPerVisit: 1.2,
    visitsPerMonth: stats.visits.value,
    redeemShare: r.redeemed + r.fullWaiting > 0 ? r.redeemed / (r.redeemed + r.fullWaiting) : 0.7,
  };

  return (
    <div className="flex max-w-[1600px] flex-col gap-4">
      <header>
        <p className="text-[13px] font-semibold text-muted">Your stamp card · changes show in the app right away</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight">Rewards</h1>
      </header>

      {program ? (
        <RewardsEditor
          program={{
            ...program,
            reward_cost: program.reward_cost === null ? null : Number(program.reward_cost),
            spend_per_visit: program.spend_per_visit === null ? null : Number(program.spend_per_visit),
          }}
          shopName={shop.name}
          color={look?.color_hex ?? "#E9C9B4"}
          rhythm={rhythm}
          canEdit={shop.role !== "staff"}
        />
      ) : (
        <p className="text-sm text-muted">This shop doesn&apos;t have a stamp card yet.</p>
      )}
    </div>
  );
}
