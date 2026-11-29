import "server-only";
import { createClient } from "@/lib/supabase/server";

export type NightSettings = {
  enabled: boolean;
  mode: "suggest" | "auto";
  weekly_budget: number;
  allow_boosts: boolean;
  allow_offers: boolean;
  allow_birthday: boolean;
  allow_tuning: boolean;
};
export type Note = { kind: string; title: string; body: string };
export type Run = { id: string; ran_at: string; notes: Note[]; stats: { extra30?: number; spent30?: number; value30?: number; bill?: number; spentWeek?: number; budget?: number } };
export type Idea = { id: string; kind: string; title: string; why: string; cost: number; predicted: number; status: string; created_at: string; decided_at: string | null };
export type Proof = { reached: number; reachedBack: number; held: number; heldBack: number };

export const NIGHT_DEFAULTS: NightSettings = {
  enabled: false, mode: "suggest", weekly_budget: 40,
  allow_boosts: true, allow_offers: true, allow_birthday: true, allow_tuning: true,
};

// settings, the latest shift notes, ideas waiting, recent history and the held-back comparison
export async function getNightShift(shopId: string) {
  const supabase = await createClient();
  const [{ data: settings }, { data: runs }, { data: ideas }, { data: proof }] = await Promise.all([
    supabase.from("night_shift_settings").select("*").eq("shop_id", shopId).maybeSingle(),
    supabase.from("night_shift_runs").select("id, ran_at, notes, stats").eq("shop_id", shopId).order("ran_at", { ascending: false }).limit(7),
    supabase.from("night_shift_ideas").select("id, kind, title, why, cost, predicted, status, created_at, decided_at").eq("shop_id", shopId).order("created_at", { ascending: false }).limit(30),
    supabase.rpc("night_shift_proof", { p_shop_id: shopId }),
  ]);
  const s = settings as (NightSettings & { weekly_budget: number | string }) | null;
  return {
    settings: s ? { ...s, weekly_budget: Number(s.weekly_budget) } : NIGHT_DEFAULTS,
    runs: (runs ?? []) as unknown as Run[],
    ideas: ((ideas ?? []) as unknown as Idea[]).map((i) => ({ ...i, cost: Number(i.cost), predicted: Number(i.predicted) })),
    proof: (proof ?? { reached: 0, reachedBack: 0, held: 0, heldBack: 0 }) as unknown as Proof,
  };
}
