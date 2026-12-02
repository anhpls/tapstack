import "server-only";
import { createClient } from "@/lib/supabase/server";
import { GROUP_OF, type WalletCard } from "@/lib/wallet/types";

const NAVY = "#1F2433";

// balance is a computed column (the balance() function in postgres), which the generated types don't know about
type MembershipRow = {
  id: string;
  member_number: string;
  balance: number;
  shops: {
    id: string;
    name: string;
    category: string;
    color_hex: string;
    stamp_programs: { stamps_needed: number; reward: string; earn_type: string }[];
    reward_levels: { points: number; name: string }[] | null;
  } | null;
};

// everything in the signed in customer's stack: tapstack cards, paper cards, other programs
export async function getWallet(userId: string): Promise<WalletCard[]> {
  const supabase = await createClient();
  const [{ data, error }, { data: personal, error: pErr }] = await Promise.all([
    // only my own cards. staff can read their customers' memberships too, so filter by me
    supabase
      .from("memberships")
      .select("id, member_number, balance, shops(id, name, category, color_hex, stamp_programs(stamps_needed, reward, earn_type), reward_levels(points, name))")
      .eq("user_id", userId)
      .is("hidden_at", null)
      .order("created_at"),
    supabase.from("personal_cards").select("*").is("transferred_at", null).order("created_at"),
  ]);
  if (error) throw error;
  if (pErr) throw pErr;
  const rows = data as unknown as MembershipRow[] | null;

  const cards: WalletCard[] = [];
  for (const r of rows ?? []) {
    const shop = r.shops;
    const prog = shop?.stamp_programs?.[0];
    if (!shop || !prog) continue;
    const points = prog.earn_type === "spend";
    cards.push({
      id: r.id,
      source: "tapstack",
      shopId: shop.id,
      name: shop.name,
      group: GROUP_OF[shop.category] ?? "Coffee",
      color: shop.color_hex,
      kind: points ? "points" : "stamps",
      balance: Number(r.balance ?? 0),
      need: prog.stamps_needed,
      reward: prog.reward,
      levels: points ? [...(shop.reward_levels ?? [])].sort((a, b) => a.points - b.points) : [],
      memberNumber: r.member_number,
      code: null,
      codeFormat: null,
    });
  }
  for (const p of personal ?? []) {
    const program = p.kind === "program";
    cards.push({
      id: p.id,
      source: program ? "program" : "paper",
      shopId: null,
      name: p.shop_name,
      group: GROUP_OF[p.category] ?? "Coffee",
      color: p.color_hex ?? NAVY,
      kind: program ? "code" : "stamps",
      balance: p.pending_stamps,
      need: p.stamps_needed,
      reward: "Reward",
      levels: [],
      memberNumber: null,
      code: p.member_code,
      codeFormat: p.code_format as WalletCard["codeFormat"],
    });
  }
  return cards;
}
