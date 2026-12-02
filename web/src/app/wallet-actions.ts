"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { describeOffer, offerStub } from "@/lib/domain/offers";

export type CardOffer = { id: string; stub: string; title: string; name: string; endsAt: string; needsCode: boolean };
export type CardEvent = { at: string; text: string };

// offers and history for one tapstack card, loaded when it's opened
export async function cardDetails(membershipId: string): Promise<{ offers: CardOffer[]; history: CardEvent[] }> {
  const supabase = await createClient();
  const [{ data: offers }, { data: hist }] = await Promise.all([
    supabase.rpc("my_offers", { p_membership_id: membershipId }),
    supabase.rpc("card_history", { p_membership_id: membershipId }),
  ]);
  return {
    offers: (offers ?? []).map((o) => ({
      id: o.id,
      stub: offerStub(o),
      title: describeOffer(o),
      name: o.name,
      endsAt: o.ends_at,
      needsCode: o.require_code,
    })),
    history: (hist ?? []).slice(0, 6).map((h) => ({
      at: h.happened_at,
      text:
        h.kind === "reward"
          ? `${h.note ?? "Reward"} used`
          : h.kind === "adjustment"
            ? `${h.change > 0 ? "+" : ""}${h.change} fixed by the shop`
            : `+${h.change}${h.bonus ? ` (${h.bonus} bonus)` : ""}`,
    })),
  };
}

// stamp cards: a 4 digit code staff type in to redeem. good for 5 minutes
export async function requestReward(membershipId: string): Promise<{ code?: string; error?: string }> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("request_redemption", { p_membership_id: membershipId });
  if (error) return { error: error.message };
  return { code: data?.[0]?.code };
}

// an offer's code to show at the counter. good for 10 minutes
export async function requestOfferCode(membershipId: string, offerId: string): Promise<{ code?: string; error?: string }> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("request_offer", { p_membership_id: membershipId, p_offer_id: offerId });
  if (error) return { error: error.message };
  return { code: data ?? undefined };
}

export type ProgramInput = { name: string; category: string; code: string; format: "barcode" | "qr" | "number" | "phone"; color: string };

// another brand's member card. tapstack only keeps the code to show at their register
export async function addProgramCard(p: ProgramInput): Promise<string | null> {
  const name = p.name.trim();
  const code = p.code.trim();
  if (!name || name.length > 60) return "Give the program a name.";
  if (code.length < 3 || code.length > 64) return "Add the member number or barcode.";
  if (!["cafe", "boba", "bakery", "restaurant"].includes(p.category)) return "Pick what kind of place it is.";
  if (!/^#[0-9A-Fa-f]{6}$/.test(p.color)) return "Pick a card color.";
  const supabase = await createClient();
  const { error } = await supabase.from("personal_cards").insert({
    shop_name: name,
    category: p.category,
    stamps_needed: 1,
    kind: "program",
    member_code: code,
    code_format: p.format,
    color_hex: p.color,
  });
  if (error) return error.message;
  revalidatePath("/");
  revalidatePath("/explore");
  return null;
}

// take any card out of the stack. tapstack cards are only hidden, so stamps come back if you join again.
// paper cards and other programs only live here, so those are deleted
export async function removeCard(id: string, source: "tapstack" | "paper" | "program"): Promise<string | null> {
  const supabase = await createClient();
  const { error } =
    source === "tapstack"
      ? await supabase.rpc("hide_membership", { p_membership_id: id })
      : await supabase.from("personal_cards").delete().eq("id", id).is("transferred_at", null);
  if (error) return error.message;
  revalidatePath("/");
  revalidatePath("/explore");
  return null;
}

// join a tapstack shop from explore
export async function joinShop(shopId: string): Promise<string | null> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("join_shop", { p_shop_id: shopId, p_source: "app" });
  if (error) return error.message;
  revalidatePath("/");
  revalidatePath("/explore");
  return null;
}
