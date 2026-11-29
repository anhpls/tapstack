import "server-only";
import { createClient } from "@/lib/supabase/server";

export const RANGES = [7, 30, 90] as const;
export type Range = (typeof RANGES)[number];

type Row = {
  visits: number;
  new_members: number;
  rewards: number;
  active_count: number;
  repeat_count: number;
};

// % of active customers who came in 2+ times
const returnRate = (r?: Row) =>
  r?.active_count ? Math.round((r.repeat_count / r.active_count) * 100) : 0;

export async function getOverviewStats(shopId: string, days: Range) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("overview_stats", {
    p_shop_id: shopId,
    p_days: days,
  });
  if (error) throw error;

  const now = data?.find((r) => r.period === "current");
  const before = data?.find((r) => r.period === "previous");

  return {
    visits: { value: now?.visits ?? 0, before: before?.visits ?? 0 },
    newMembers: {
      value: now?.new_members ?? 0,
      before: before?.new_members ?? 0,
    },
    rewards: { value: now?.rewards ?? 0, before: before?.rewards ?? 0 },
    cameBack: { value: returnRate(now), before: returnRate(before) },
  };
}
