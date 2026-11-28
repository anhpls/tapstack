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
export type TransferResult = {
  claimed?: number;
  max?: number;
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

// search for card
export async function findCard(raw: string): Promise<CounterResult> {
  const card = await loadCard(normalize(raw));
  return card ? { card } : { error: "No card with that number at this shop." };
}

// give stamps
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

// redeem rewards for this shop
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

// look up a "verify at shop" code for this shop
export async function findTransfer(code: string): Promise<TransferResult> {
  const shop = await getCurrentShop();
  const supabase = await createClient();
  const [{ data }, { data: program }] = await Promise.all([
    supabase
      .from("transfer_requests")
      .select("claimed_stamps")
      .eq("shop_id", shop.id)
      .eq("code", code.trim())
      .eq("status", "pending")
      .gt("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("stamp_programs")
      .select("stamps_needed")
      .eq("shop_id", shop.id)
      .maybeSingle(),
  ]);

  if (!data)
    return { error: "No transfer with that code. It may have expired." };
  // same cap the db uses: a full card, or the claim if that's higher
  return {
    claimed: data.claimed_stamps,
    max: Math.max(program?.stamps_needed ?? 0, data.claimed_stamps),
  };
}

// staff checked the paper card, move the confirmed stamps over
export async function completeTransfer(
  code: string,
  confirmed: number,
): Promise<TransferResult> {
  const shop = await getCurrentShop();
  const supabase = await createClient();
  const { data: balance, error } = await supabase.rpc("complete_transfer", {
    p_code: code.trim(),
    p_shop_id: shop.id,
    p_confirmed: confirmed,
  });
  if (error) return { error: error.message };
  return {
    message: `Moved ${confirmed} stamp${confirmed === 1 ? "" : "s"}. Their card is at ${balance} now.`,
  };
}
