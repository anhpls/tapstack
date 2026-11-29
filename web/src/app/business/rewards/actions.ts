"use server";

import { revalidatePath } from "next/cache";
import { getCurrentShop } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export type ProgramState = { error?: string; saved?: boolean };

// "$1.80", "1.8" -> 1.8. blank -> null (they skipped it)
const money = (v: FormDataEntryValue | null) => {
  const s = String(v ?? "").replace(/[$,\s]/g, "");
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : NaN;
};

export async function saveProgram(_prev: ProgramState, form: FormData): Promise<ProgramState> {
  const shop = await getCurrentShop();
  if (shop.role === "staff") return { error: "Only owners and managers can change the card." };

  const reward = String(form.get("reward") ?? "").trim();
  const needed = Number(form.get("stamps_needed"));
  const perVisit = Number(form.get("max_stamps_per_visit"));
  const cooldown = Number(form.get("cooldown_minutes"));
  const cost = money(form.get("reward_cost"));
  const spend = money(form.get("spend_per_visit"));

  // check here for nice messages, the db checks again anyway
  if (!reward) return { error: "Give the reward a name." };
  if (!Number.isInteger(needed) || needed < 1 || needed > 50) return { error: "Stamps needed has to be 1 to 50." };
  if (!Number.isInteger(perVisit) || perVisit < 1 || perVisit > 20) return { error: "Stamps per visit has to be 1 to 20." };
  if (!Number.isInteger(cooldown) || cooldown < 0 || cooldown > 30) return { error: "The wait between stamps has to be 0 to 30 minutes." };
  if (Number.isNaN(cost) || (cost !== null && (cost < 0 || cost > 500))) return { error: "Your cost to make the reward looks off." };
  if (Number.isNaN(spend) || (spend !== null && (spend <= 0 || spend > 1000))) return { error: "The spend per visit looks off." };

  const supabase = await createClient();
  // coming from points? convert balances first, never 1 point = 1 stamp
  const { data: now } = await supabase.from("stamp_programs").select("earn_type, stamps_needed").eq("shop_id", shop.id).maybeSingle();
  if (now?.earn_type === "spend") {
    const mode = String(form.get("convert") ?? "keep") === "reset" ? "reset" : "keep";
    const { error: cErr } = await supabase.rpc("convert_balances", { p_shop_id: shop.id, p_mode: mode, p_from_needed: now.stamps_needed, p_to_needed: needed });
    if (cErr) return { error: cErr.message };
  }
  const { data, error } = await supabase
    .from("stamp_programs")
    .update({
      reward,
      stamps_needed: needed,
      max_stamps_per_visit: perVisit,
      cooldown_minutes: cooldown,
      reward_cost: cost,
      spend_per_visit: spend,
      earn_type: "visit", // saving the stamp card switches the shop to stamps
    })
    .eq("shop_id", shop.id)
    .select("id"); // ask for the row back so we can tell if it actually saved

  if (error) return { error: error.message };
  // rls blocking an update doesn't error, it just changes 0 rows
  if (!data?.length) return { error: "Couldn't save. Do you have access to this shop?" };

  revalidatePath("/business", "layout"); // overview + customers use stamps_needed too
  return { saved: true };
}

export type Level = { id?: string; points: number; name: string; cost: number | null };
export type PointsValues = { points_per_dollar: number; min_spend: number; points_expire_months: number | null; levels: Level[]; convert?: "keep" | "reset" };

// save the points program and its reward ladder. returns an error message or null
export async function savePoints(v: PointsValues): Promise<string | null> {
  const shop = await getCurrentShop();
  if (shop.role === "staff") return "Only owners and managers can change rewards.";

  if (!Number.isInteger(v.points_per_dollar) || v.points_per_dollar < 1 || v.points_per_dollar > 10) return "Points per dollar has to be 1 to 10.";
  if (!(v.min_spend >= 0 && v.min_spend <= 500)) return "The minimum bill has to be $0 to $500.";
  if (v.points_expire_months !== null && ![6, 12].includes(v.points_expire_months)) return "Pick when points expire.";
  const levels = v.levels.map((l) => ({ ...l, name: l.name.trim() }));
  if (levels.length < 2 || levels.length > 4) return "Have 2 to 4 rewards on the ladder.";
  for (const l of levels) {
    if (!l.name) return "Every reward needs a name.";
    if (!Number.isInteger(l.points) || l.points < 1 || l.points > 100000) return `“${l.name}” needs a points number.`;
    if (l.cost !== null && !(l.cost >= 0 && l.cost <= 1000)) return `“${l.name}” has a cost that looks off.`;
  }
  if (new Set(levels.map((l) => l.points)).size !== levels.length) return "Two rewards can't cost the same number of points.";

  const supabase = await createClient();
  // the cheapest rung stands in for the old stamp card reward, so anything reading those still works
  const first = [...levels].sort((a, b) => a.points - b.points)[0];
  // coming from stamps? convert balances first, never 1 stamp = 1 point
  const { data: now } = await supabase.from("stamp_programs").select("earn_type, stamps_needed").eq("shop_id", shop.id).maybeSingle();
  if (now && now.earn_type !== "spend") {
    const { error: cErr } = await supabase.rpc("convert_balances", { p_shop_id: shop.id, p_mode: v.convert === "reset" ? "reset" : "keep", p_from_needed: now.stamps_needed, p_to_needed: first.points });
    if (cErr) return cErr.message;
  }
  const { data, error } = await supabase
    .from("stamp_programs")
    .update({
      earn_type: "spend",
      points_per_dollar: v.points_per_dollar,
      min_spend: v.min_spend,
      points_expire_months: v.points_expire_months,
      reward: first.name,
      stamps_needed: Math.min(50, Math.max(1, first.points)),
    })
    .eq("shop_id", shop.id)
    .select("id");
  if (error) return error.message;
  if (!data?.length) return "Couldn't save. Do you have access to this shop?";

  // replace the whole ladder. past redemptions keep the reward name, so nothing is lost
  const { error: delErr } = await supabase.from("reward_levels").delete().eq("shop_id", shop.id);
  if (delErr) return delErr.message;
  const { error: insErr } = await supabase
    .from("reward_levels")
    .insert(levels.map((l) => ({ shop_id: shop.id, points: l.points, name: l.name, cost: l.cost })));
  if (insErr) return insErr.message;

  revalidatePath("/business", "layout");
  return null;
}
