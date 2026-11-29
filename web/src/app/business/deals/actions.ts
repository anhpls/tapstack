"use server";

import { revalidatePath } from "next/cache";
import { getCurrentShop } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export type DealState = { error?: string; saved?: boolean };

const AUDIENCES = ["everyone", "new", "drifting", "birthday"] as const;

export async function addDeal(prev: DealState, form: FormData): Promise<DealState> {
  return saveDeal(null, form);
}

// change a live or scheduled deal. past ones stay as history
export async function updateDeal(id: string, form: FormData): Promise<DealState> {
  return saveDeal(id, form);
}

async function saveDeal(id: string | null, form: FormData): Promise<DealState> {
  const shop = await getCurrentShop();
  if (shop.role === "staff") return { error: "Only owners and managers can add deals." };

  const name = String(form.get("name") ?? "").trim();
  const multiplier = Number(form.get("multiplier"));
  const startsAt = String(form.get("starts_at") ?? "");
  const endsAt = String(form.get("ends_at") ?? "");
  // repeating deals: weekdays (1 = mon) and optional hours, like "tue + wed, 2 to 5 pm"
  const days = String(form.get("days") ?? "").split(",").map(Number).filter((d) => d >= 1 && d <= 7);
  const from = String(form.get("start_time") ?? "");
  const until = String(form.get("end_time") ?? "");
  const audience = String(form.get("audience") ?? "everyone");

  if (!name || name.length > 60) return { error: "Give the deal a name (up to 60 characters)." };
  if (![2, 3, 4, 5].includes(multiplier)) return { error: "Pick 2x to 5x." };
  if (!startsAt || !endsAt) return { error: "Pick when it starts and ends." };
  if (new Date(endsAt) <= new Date(startsAt)) return { error: "The end has to be after the start." };
  if (new Date(endsAt) <= new Date()) return { error: "That deal would already be over." };
  if ((from && !until) || (!from && until) || (from && until && from >= until)) return { error: "The daily hours need a start before the end." };
  if (!AUDIENCES.includes(audience as (typeof AUDIENCES)[number])) return { error: "Pick who it's for." };

  const supabase = await createClient();
  const row = {
    shop_id: shop.id,
    name,
    multiplier,
    starts_at: startsAt,
    ends_at: endsAt,
    days_of_week: days.length && days.length < 7 ? days : null, // every day = no filter
    start_time: from || null,
    end_time: until || null,
    audience,
  };
  if (id) {
    // only deals that haven't ended can be edited
    const { data, error } = await supabase.from("stamp_promos").update(row).eq("id", id).eq("shop_id", shop.id).gt("ends_at", new Date().toISOString()).select("id");
    if (error) return { error: error.message };
    if (!data?.length) return { error: "That deal already ended, so it can't be changed. Run it again instead." };
  } else {
    // unlike update, a blocked insert DOES throw an rls error, so no row check needed
    const { error } = await supabase.from("stamp_promos").insert(row);
    if (error) return { error: error.message };
  }
  revalidatePath("/business/deals");
  return { saved: true };
}

// stop a live deal right now
export async function endDeal(id: string) {
  const shop = await getCurrentShop();
  const supabase = await createClient();
  const now = new Date().toISOString();
  await supabase.from("stamp_promos").update({ ends_at: now })
    .eq("id", id).eq("shop_id", shop.id)
    .lte("starts_at", now); // only if it already started
  revalidatePath("/business/deals");
}

// cancel one that hasn't started yet
export async function deleteDeal(id: string) {
  const shop = await getCurrentShop();
  const supabase = await createClient();
  await supabase.from("stamp_promos").delete()
    .eq("id", id).eq("shop_id", shop.id)
    .gt("starts_at", new Date().toISOString()); // past deals stay as history
  revalidatePath("/business/deals");
}
