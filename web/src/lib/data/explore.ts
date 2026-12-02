import "server-only";
import { createClient } from "@/lib/supabase/server";

export type ExploreShop = { id: string; name: string; category: string; color: string; address: string | null; program: string; joined: boolean };

// every real tapstack shop (no demo cafés), and whether you've already joined
export async function getExplore(userId: string) {
  const supabase = await createClient();
  // your cards first, so a demo café you're in still shows up
  const { data: mine } = await supabase.from("memberships").select("shop_id").eq("user_id", userId).is("hidden_at", null);
  const myIds = (mine ?? []).map((m) => m.shop_id);
  const [{ data: shops, error }, { data: programs }] = await Promise.all([
    supabase
      .from("shops")
      .select("id, name, category, color_hex, address, stamp_programs(stamps_needed, reward, earn_type), reward_levels(points, name)")
      // real shops, plus any demo café that's yours. other people's demo cafés stay hidden
      .or(myIds.length ? `is_demo.eq.false,id.in.(${myIds.join(",")})` : "is_demo.eq.false")
      .order("name"),
    supabase.from("personal_cards").select("shop_name").eq("kind", "program").is("transferred_at", null),
  ]);
  if (error) throw error;
  const joined = new Set(myIds);
  const list: ExploreShop[] = (shops ?? []).flatMap((s) => {
    const p = s.stamp_programs?.[0];
    if (!p) return [];
    const levels = [...(s.reward_levels ?? [])].sort((a, b) => a.points - b.points);
    const program =
      p.earn_type === "spend"
        ? levels.length
          ? `Points · ${levels[0].name.toLowerCase()} at ${levels[0].points}`
          : `Points · ${p.reward.toLowerCase()} at ${p.stamps_needed}`
        : `${p.stamps_needed} stamps = ${p.reward.toLowerCase()}`;
    return [{ id: s.id, name: s.name, category: s.category, color: s.color_hex, address: s.address, program, joined: joined.has(s.id) }];
  });
  return { shops: list, programNames: (programs ?? []).map((p) => p.shop_name.toLowerCase()) };
}
