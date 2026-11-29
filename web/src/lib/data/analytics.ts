import "server-only";
import { createClient } from "@/lib/supabase/server";
import { SHOP_TZ } from "@/lib/utils/tz";

// today vs the same weekday over the last 4 weeks, by hour
export async function getTodayVsTypical(shopId: string, tz = SHOP_TZ) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("today_vs_typical", { p_shop_id: shopId, p_tz: tz });
  if (error) throw error;
  return data ?? [];
}
export type HourRow = Awaited<ReturnType<typeof getTodayVsTypical>>[number];

// regulars who are way past their usual gap
export async function getDrift(shopId: string, limit = 20) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("drift_candidates", { p_shop_id: shopId, p_limit: limit });
  if (error) throw error;
  return (data ?? []).map((d) => {
    const overdue = d.days_since / Math.max(d.avg_gap_days, 1); // 3 = three times their normal gap
    const toGo = d.stamps_needed - d.balance;
    const why =
      `Usually back every ${Math.round(d.avg_gap_days)} days, now ${d.days_since} days away.` +
      (toGo > 0 && toGo <= 2 ? ` ${toGo} stamp${toGo === 1 ? "" : "s"} from a reward.` : "");
    return { ...d, overdue, why };
  });
}
export type DriftRow = Awaited<ReturnType<typeof getDrift>>[number];

// every deal that has started, measured against the same days and hours the 4 weeks before
export async function getDeals(shopId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("deal_results", { p_shop_id: shopId });
  if (error) throw error;
  const now = Date.now();
  return (data ?? []).map((d) => {
    const extra = Math.round(d.visits - d.expected);
    return {
      ...d,
      extra,
      lift: d.expected > 0 ? extra / d.expected : null, // null = nothing to compare against yet
      perTen: d.bonus_stamps > 0 ? (extra / d.bonus_stamps) * 10 : null, // extra visits per 10 bonus stamps
      live: new Date(d.ends_at).getTime() > now,
    };
  });
}
export type DealResult = Awaited<ReturnType<typeof getDeals>>[number];

// the insights page's numbers come back as one json blob, so describe its shape here
export type InsightsData = {
  heat: { dow: number; hour: number; n: number }[];
  week: { dow: number; avg: number; low: number; high: number }[];
  gaps: { days: number; n: number }[];
  rewards: {
    needed: number;
    stampsOut: number;
    fullWaiting: number;
    redeemed: number;
    avgDaysToFirst: number | null;
    redeemedOld: number;
    cameBackAfter: number;
  };
  stall: { stamps: number; n: number }[];
  loop: { joined: number; secondVisit: number; rewarded: number; backAfterReward: number };
  cohorts: { week: string; size: number; active: Record<string, number> }[];
  sources: { source: string; n: number }[];
};

export async function getInsights(shopId: string, tz = SHOP_TZ) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("shop_insights", { p_shop_id: shopId, p_tz: tz });
  if (error) throw error;
  return data as unknown as InsightsData; // shape is set by the sql above
}

// one day, event by event (for the replay)
export async function getDayEvents(shopId: string, day: string, tz = SHOP_TZ) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("day_events", { p_shop_id: shopId, p_day: day, p_tz: tz });
  if (error) throw error;
  return data ?? [];
}
export type DayEvent = Awaited<ReturnType<typeof getDayEvents>>[number];
