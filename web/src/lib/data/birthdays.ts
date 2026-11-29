import "server-only";
import { createClient } from "@/lib/supabase/server";

export type ShopBirthdays = { members: number; saved: number; upcoming: number; thisWeek: string[] };

// counts plus which cards are in birthday week right now. the db never hands out dates
export async function getShopBirthdays(shopId: string): Promise<ShopBirthdays> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("shop_birthdays", { p_shop_id: shopId });
  if (error || !data) return { members: 0, saved: 0, upcoming: 0, thisWeek: [] };
  return data as unknown as ShopBirthdays;
}
