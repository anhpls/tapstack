"use server";

import { revalidatePath } from "next/cache";
import { getCurrentShop } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

// staff fix a wrong count: -5 to +5 (the db only lets owners and managers)
export async function adjustStamps(memberNumber: string, change: number) {
  await getCurrentShop(); // signed in staff only
  const supabase = await createClient();
  const { error } = await supabase.rpc("adjust_stamps", { p_member_number: memberNumber, p_change: change });
  revalidatePath("/business/customers");
  return error?.message ?? null;
}

// tags + private notes about a customer. only this shop's staff can read them
export async function saveMemberProfile(membershipId: string, tags: string[], note: string) {
  await getCurrentShop();
  const clean = Array.from(new Set(tags.map((t) => t.trim()).filter(Boolean))).slice(0, 10);
  if (clean.some((t) => t.length > 24)) return "Keep tags under 24 characters.";
  if (note.length > 500) return "Notes can be up to 500 characters.";

  const supabase = await createClient();
  const { error } = await supabase.from("member_profiles").upsert({
    membership_id: membershipId,
    tags: clean,
    note: note.trim() || null,
    updated_at: new Date().toISOString(),
  });
  revalidatePath("/business/customers");
  return error?.message ?? null;
}
