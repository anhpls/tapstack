import "server-only";
import { createClient } from "@/lib/supabase/server";

// counter activity, newest first. overview shows a few, the activity page shows history
export async function getFeed(shopId: string, opts: { limit?: number; days?: number } = {}) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("shop_feed", {
    p_shop_id: shopId,
    p_limit: opts.limit ?? 12,
    p_days: opts.days ?? 7,
  });
  if (error) throw error;
  return data ?? [];
}

export type FeedItem = Awaited<ReturnType<typeof getFeed>>[number];
