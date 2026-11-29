import { Suspense } from "react";
import { getCurrentShop } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getCustomers } from "@/lib/data/customers";
import { getOverviewStats } from "@/lib/data/stats";
import { getInsights } from "@/lib/data/analytics";
import { RewardsEditor, type ShopRhythm } from "@/components/rewards/rewards-editor";
import { PointsEditor } from "@/components/rewards/points-editor";
import { ProgramPicker } from "@/components/rewards/program-picker";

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
  const [{ data: program }, { data: look }, { customers }, stats, insights, { data: levels }, { data: bills }] = await Promise.all([
    supabase
      .from("stamp_programs")
      .select("reward, stamps_needed, max_stamps_per_visit, cooldown_minutes, reward_cost, spend_per_visit, earn_type, points_per_dollar, min_spend, points_expire_months")
      .eq("shop_id", shop.id)
      .maybeSingle(),
    supabase.from("shops").select("color_hex").eq("id", shop.id).single(),
    getCustomers(shop.id),
    getOverviewStats(shop.id, 30),
    getInsights(shop.id, shop.timezone),
    supabase.from("reward_levels").select("id, points, name, cost").eq("shop_id", shop.id).order("points"),
    // real bills from scanned receipts, newest 300
    supabase
      .from("stamps")
      .select("bill, memberships!inner(shop_id)")
      .eq("memberships.shop_id", shop.id)
      .not("bill", "is", null)
      .order("created_at", { ascending: false })
      .limit(300),
  ]);
  const billList = (bills ?? []).map((b) => Number(b.bill)).filter((n) => n > 0);
  const avgBill = billList.length >= 5 ? billList.reduce((a, b) => a + b, 0) / billList.length : Number(program?.spend_per_visit ?? 0) || 40;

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
        <p className="text-[13px] font-semibold text-muted">How customers earn · changes show in the app right away</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight">Rewards</h1>
      </header>

      {program ? (
        <ProgramPicker
          current={program.earn_type === "spend" ? "spend" : "visit"}
          stamps={
            <RewardsEditor
              program={{
                reward: program.reward,
                stamps_needed: program.stamps_needed,
                max_stamps_per_visit: program.max_stamps_per_visit,
                cooldown_minutes: program.cooldown_minutes,
                reward_cost: program.reward_cost === null ? null : Number(program.reward_cost),
                spend_per_visit: program.spend_per_visit === null ? null : Number(program.spend_per_visit),
              }}
              shopName={shop.name}
              color={look?.color_hex ?? "#E9C9B4"}
              rhythm={rhythm}
              canEdit={shop.role !== "staff"}
              switching={program.earn_type === "spend"}
              pointsNeeded={program.stamps_needed}
            />
          }
          points={
            <PointsEditor
              initial={{
                points_per_dollar: program.points_per_dollar,
                min_spend: Number(program.min_spend),
                points_expire_months: program.points_expire_months,
                levels: levels?.length
                  ? levels.map((l) => ({ id: l.id, points: l.points, name: l.name, cost: l.cost === null ? null : Number(l.cost) }))
                  : [
                      { points: 50, name: "Free appetizer", cost: 4 },
                      { points: 100, name: "$10 off your bill", cost: 10 },
                      { points: 200, name: "Free entrée", cost: 9 },
                    ],
              }}
              shopName={shop.name}
              color={look?.color_hex ?? "#E9C9B4"}
              avgBill={Math.round(avgBill * 100) / 100}
              canEdit={shop.role !== "staff"}
              switching={program.earn_type !== "spend"}
              stampsNeeded={program.stamps_needed}
            />
          }
        />
      ) : (
        <p className="text-sm text-muted">This shop doesn&apos;t have a stamp card yet.</p>
      )}
    </div>
  );
}
