"use server";

import { revalidatePath } from "next/cache";
import { getCurrentShop } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { NightSettings } from "@/lib/data/night-shift";

export async function saveNightShift(s: NightSettings) {
  const shop = await getCurrentShop();
  if (shop.role === "staff") return "Only owners and managers can change Night Shift.";
  if (!["suggest", "auto"].includes(s.mode)) return "Pick a mode.";
  if (!(s.weekly_budget >= 0 && s.weekly_budget <= 5000)) return "The budget has to be $0 to $5,000 a week.";
  const supabase = await createClient();
  const { error } = await supabase.from("night_shift_settings").upsert({ shop_id: shop.id, ...s, updated_at: new Date().toISOString() });
  if (error) return error.message;
  revalidatePath("/business", "layout");
  return null;
}

// for trying it out: do tonight's work now
export async function runNightShift() {
  const shop = await getCurrentShop();
  const supabase = await createClient();
  const { error } = await supabase.rpc("night_shift_plan", { p_shop_id: shop.id });
  revalidatePath("/business", "layout");
  return error?.message ?? null;
}

export async function decideIdea(id: string, approve: boolean) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("night_shift_decide", { p_idea_id: id, p_approve: approve });
  revalidatePath("/business", "layout");
  return error?.message ?? null;
}
