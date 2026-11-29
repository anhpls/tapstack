import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

// is this shop on stamps or points, and what does one visit usually earn
export const getProgramKind = cache(async (shopId: string) => {
  const supabase = await createClient();
  const { data } = await supabase
    .from("stamp_programs")
    .select("earn_type, points_per_dollar, spend_per_visit")
    .eq("shop_id", shopId)
    .maybeSingle();
  const points = data?.earn_type === "spend";
  const bill = Number(data?.spend_per_visit ?? 0) || 40;
  return { points, bill, perVisit: points ? Math.floor(bill * (data?.points_per_dollar ?? 1)) : 1.2 };
});
