"use server";

import { revalidatePath } from "next/cache";
import { getCurrentShop } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export type OfferInput = {
  name: string;
  kind: "bogo" | "percent" | "amount" | "addon" | "price";
  item: string;
  free_item: string;
  value: number | null;
  min_spend: number | null;
  cost_per_use: number | null;
  start: string; // yyyy-mm-dd in the shop's clock
  end: string;
  days: number[];
  from: string; // hh:mm or ""
  until: string;
  audience: "everyone" | "new" | "drifting" | "birthday";
  limit_kind: "once" | "weekly" | "first" | "none";
  limit_n: number | null;
  require_code: boolean;
};

// "2026-12-01" at midnight in the shop's own time zone, as a real timestamp
function shopMidnight(ymd: string, tz: string, endOfDay = false) {
  const [y, m, d] = ymd.split("-").map(Number);
  const guess = new Date(Date.UTC(y, m - 1, d, endOfDay ? 23 : 0, endOfDay ? 59 : 0, endOfDay ? 59 : 0));
  // how far the shop's clock is from utc at that moment
  const local = new Date(guess.toLocaleString("en-US", { timeZone: tz }));
  const utc = new Date(guess.toLocaleString("en-US", { timeZone: "UTC" }));
  return new Date(guess.getTime() - (local.getTime() - utc.getTime()));
}

export async function addOffer(o: OfferInput): Promise<string | null> {
  return saveOffer(null, o);
}

// change a live or scheduled offer. uses so far stay counted
export async function updateOffer(id: string, o: OfferInput): Promise<string | null> {
  return saveOffer(id, o);
}

async function saveOffer(id: string | null, o: OfferInput): Promise<string | null> {
  const shop = await getCurrentShop();
  if (shop.role === "staff") return "Only owners and managers can create offers.";

  const name = o.name.trim();
  if (!name || name.length > 60) return "Give the offer a name (up to 60 characters).";
  if (o.item.length > 60 || o.free_item.length > 60) return "Keep item names under 60 characters.";
  if (o.kind === "percent" && !(o.value && o.value >= 1 && o.value <= 90)) return "Percent off has to be 1 to 90.";
  if ((o.kind === "amount" || o.kind === "price") && !(o.value && o.value > 0)) return "Enter the amount.";
  if (o.kind === "addon" && !o.free_item.trim()) return "Say what they get free.";
  if (o.min_spend !== null && !(o.min_spend >= 0)) return "The minimum bill looks off.";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(o.start) || !/^\d{4}-\d{2}-\d{2}$/.test(o.end)) return "Pick start and end dates.";
  const startsAt = shopMidnight(o.start, shop.timezone);
  const endsAt = shopMidnight(o.end, shop.timezone, true);
  if (endsAt <= startsAt) return "The end date has to be after the start.";
  if ((o.from && !o.until) || (!o.from && o.until)) return "Pick both a start and end time, or neither.";
  if (o.from && o.until && o.from >= o.until) return "The end time has to be after the start time.";
  if ((o.limit_kind === "weekly" || o.limit_kind === "first") && !(o.limit_n && o.limit_n >= 1)) return "Set the limit number.";

  const supabase = await createClient();
  const row = {
    shop_id: shop.id,
    name,
    kind: o.kind,
    item: o.item.trim() || null,
    free_item: o.kind === "addon" ? o.free_item.trim() : null,
    value: o.kind === "bogo" || o.kind === "addon" ? null : o.value,
    min_spend: o.min_spend,
    cost_per_use: o.cost_per_use,
    starts_at: startsAt.toISOString(),
    ends_at: endsAt.toISOString(),
    days_of_week: o.days.length && o.days.length < 7 ? o.days : null,
    start_time: o.from || null,
    end_time: o.until || null,
    audience: o.audience,
    limit_kind: o.limit_kind,
    limit_n: o.limit_kind === "weekly" || o.limit_kind === "first" ? o.limit_n : null,
    require_code: o.require_code,
  };
  if (id) {
    const { data, error } = await supabase.from("offers").update(row).eq("id", id).eq("shop_id", shop.id).gt("ends_at", new Date().toISOString()).select("id");
    if (error) return error.message;
    if (!data?.length) return "That offer already ended, so it can't be changed.";
  } else {
    const { error } = await supabase.from("offers").insert(row);
    if (error) return error.message;
  }
  revalidatePath("/business/deals");
  return null;
}

export async function endOffer(id: string) {
  const shop = await getCurrentShop();
  const supabase = await createClient();
  await supabase.from("offers").update({ ends_at: new Date().toISOString() }).eq("id", id).eq("shop_id", shop.id);
  revalidatePath("/business/deals");
}

export async function deleteOffer(id: string) {
  const shop = await getCurrentShop();
  const supabase = await createClient();
  await supabase.from("offers").delete().eq("id", id).eq("shop_id", shop.id);
  revalidatePath("/business/deals");
}
