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
  earn_type: string; // "visit" = stamps, "spend" = points
  points_per_dollar: number;
  min_spend: number;
  membership_id: string;
  multiplier: number; // the deal that applies to this card right now (1 = none)
  note: string | null;
};
export type Level = { id: string; points: number; name: string };
export type CardOffer = { id: string; name: string; kind: string; item: string | null; free_item: string | null; value: number | null; min_spend: number | null; require_code: boolean; pending_code: string | null };
export type CounterResult = {
  card?: CounterCard;
  levels?: Level[];
  offers?: CardOffer[];
  birthday?: boolean;
  added?: number; // what the last action gave, for the done screen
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
  const row = data?.[0]; // table functions come back as arrays
  return row ? ({ ...row, min_spend: Number(row.min_spend) } as CounterCard) : null;
}

// the ladder for points shops, and whether it's their birthday week
async function extras(card: CounterCard) {
  const shop = await getCurrentShop();
  const supabase = await createClient();
  const [{ data: levels }, { data: bdays }, { data: offers }] = await Promise.all([
    card.earn_type === "spend"
      ? supabase.from("reward_levels").select("id, points, name").eq("shop_id", shop.id).order("points")
      : Promise.resolve({ data: [] as Level[] }),
    supabase.rpc("shop_birthdays", { p_shop_id: shop.id }),
    // offers this customer can use right now: time, audience and limits are checked by the db
    supabase.rpc("card_offers", { p_shop_id: shop.id, p_member_number: card.member_number }),
  ]);
  const week = ((bdays as { thisWeek?: string[] } | null)?.thisWeek ?? []) as string[];
  return {
    levels: (levels ?? []) as Level[],
    birthday: week.includes(card.membership_id),
    offers: ((offers ?? []) as unknown as CardOffer[]).map((o) => ({ ...o, value: o.value === null ? null : Number(o.value), min_spend: o.min_spend === null ? null : Number(o.min_spend) })),
  };
}

// search for card
export async function findCard(raw: string): Promise<CounterResult> {
  let card = await loadCard(normalize(raw));
  // last 4 digits work too: "0042" finds TS-1000042 if only one card ends that way
  if (!card && /^\d{3,6}$/.test(raw.trim())) {
    const shop = await getCurrentShop();
    const supabase = await createClient();
    const { data } = await supabase.from("memberships").select("member_number").eq("shop_id", shop.id).is("hidden_at", null).like("member_number", `%${raw.trim()}`).limit(2);
    if (data?.length === 1) card = await loadCard(data[0].member_number);
    else if (data && data.length > 1) return { error: "More than one card ends that way. Type the full number." };
  }
  return card ? { card, ...(await extras(card)) } : { error: "No card with that number at this shop." };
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
    added,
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

// points for a bill. receiptKey stops the same receipt earning twice
export async function givePoints(number: string, bill: number, receiptKey: string | null): Promise<CounterResult> {
  const before = await loadCard(number);
  if (!before) return { error: "No card with that number at this shop." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("give_points", { p_member_number: number, p_bill: bill, p_receipt_key: receiptKey ?? undefined });
  if (error) return { card: before, error: error.message };
  const card = await loadCard(number);
  const added = (card?.balance ?? 0) - before.balance;
  return { card: card ?? before, added, message: `+${added} points` };
}

// use points on one reward from the ladder
export async function redeemLevel(number: string, levelId: string, name: string): Promise<CounterResult> {
  const before = await loadCard(number);
  if (!before) return { error: "No card with that number at this shop." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("redeem_level", { p_member_number: number, p_level_id: levelId });
  if (error) return { card: before, error: error.message };
  const card = await loadCard(number);
  return { card: card ?? before, message: `Redeemed: ${name}` };
}

// take back your own last visit or redemption, within 2 minutes
export async function undoLast(number: string): Promise<CounterResult> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("undo_last", { p_member_number: number });
  if (error) return { error: error.message };
  const card = await loadCard(number);
  return card ? { card, ...(await extras(card)), message: "Undone" } : { message: "Undone" };
}

export type Waiting = { kind: "redeem" | "offer" | "transfer"; ref: string; member_number: string | null; detail: number; expires_at: string; created_at: string };

// people who tapped "use reward" or "verify paper card" in the app
export async function getWaiting(): Promise<Waiting[]> {
  const shop = await getCurrentShop();
  const supabase = await createClient();
  const { data } = await supabase.rpc("counter_waiting", { p_shop_id: shop.id });
  return (data ?? []) as unknown as Waiting[];
}

// staff rang it up on their register, now mark the offer used. code = the one on their phone, if needed
export async function useOffer(number: string, offerId: string, code: string | null, bill: number | null): Promise<CounterResult> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("use_offer", { p_member_number: number, p_offer_id: offerId, p_code: code ?? undefined, p_bill: bill ?? undefined });
  if (error) return { error: error.message };
  const card = await loadCard(number);
  return card ? { card, ...(await extras(card)), message: "Offer used" } : { message: "Offer used" };
}
