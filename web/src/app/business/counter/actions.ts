"use server";

import { getCurrentShop } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export type CounterCard = {
  member_number: string;
  balance: number;
  stamps_needed: number;
  reward: string;
  max_per_visit: number;
  pending_code: string | null;
};
export type CounterResult = {
  card?: CounterCard;
  error?: string;
  message?: string;
};

// "1000123" and "ts-1000123" both become "TS-1000123"
const normalize = (raw: string) => {
  const s = raw.trim().toUpperCase();
  return /^\d+$/.test(s) ? `TS-${s}` : s;
};

async function loadCard(number: string) {
  const shop = await getCurrentShop();
  const supabase = await createClient();
  const { data } = await supabase.rpc("counter_card", {
    p_shop_id: shop.id,
    p_member_number: number,
  });
  return data?.[0] ?? null; // table functions come back as arrays
}

export async function findCard(raw: string): Promise<CounterResult> {
  const card = await loadCard(normalize(raw));
  return card ? { card } : { error: "No card with that number at this shop." };
}

export async function giveStamps(
  number: string,
  count: number,
): Promise<CounterResult> {
  // make sure it's this shop's card before touching it
  const before = await loadCard(number);
  if (!before) return { error: "No card with that number at this shop." };

  const supabase = await createClient();
  // the db handles cooldowns, limits, and deal bonuses
  const { error } = await supabase.rpc("give_stamps", {
    p_member_number: number,
    p_count: count,
  });
  if (error) return { card: before, error: error.message };

  const card = await loadCard(number);
  const added = (card?.balance ?? 0) - before.balance; // includes any deal bonus
  return {
    card: card ?? before,
    message: `+${added} stamp${added === 1 ? "" : "s"}`,
  };
}

export async function redeem(number: string): Promise<CounterResult> {
  const before = await loadCard(number);
  if (!before) return { error: "No card with that number at this shop." };

  const supabase = await createClient();
  const { error } = await supabase.rpc("redeem_reward", {
    p_member_number: number,
  });
  if (error) return { card: before, error: error.message };

  const card = await loadCard(number);
  return { card: card ?? before, message: `Redeemed: ${before.reward}` };
}
