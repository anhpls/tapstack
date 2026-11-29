import "server-only";
import { createClient } from "@/lib/supabase/server";

// codes customers are holding up at the counter right now
export async function getAttention(shopId: string) {
  const supabase = await createClient();
  const now = new Date().toISOString();

  const [{ data: rewards }, { data: transfers }, { data: program }] = await Promise.all([
    // reward codes live on the card, so join through memberships to filter by shop
    supabase
      .from("redemption_requests")
      .select("id, code, expires_at, memberships!inner(member_number, shop_id)")
      .eq("memberships.shop_id", shopId)
      .eq("status", "pending")
      .gt("expires_at", now)
      .order("expires_at"),
    supabase
      .from("transfer_requests")
      .select("id, code, claimed_stamps, expires_at")
      .eq("shop_id", shopId)
      .eq("status", "pending")
      .gt("expires_at", now)
      .order("expires_at"),
    supabase.from("stamp_programs").select("reward").eq("shop_id", shopId).maybeSingle(),
  ]);

  return {
    rewards: (rewards ?? []).map((r) => ({
      id: r.id,
      code: r.code,
      expiresAt: r.expires_at,
      member: r.memberships.member_number,
      reward: program?.reward ?? "Reward",
    })),
    transfers: (transfers ?? []).map((t) => ({
      id: t.id,
      code: t.code,
      claimed: t.claimed_stamps,
      expiresAt: t.expires_at,
    })),
  };
}

export type Attention = Awaited<ReturnType<typeof getAttention>>;
