"use server";

import { revalidatePath } from "next/cache";
import { getCurrentShop } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { FONTS, SCHEMES } from "@/lib/posters/poster";
import type { TentDesign } from "@/lib/posters/tent";

// save the tents' own design. returns an error message or null
export async function saveTent(t: TentDesign) {
  const shop = await getCurrentShop();
  if (shop.role === "staff") return "Only owners and managers can change the table tents.";
  if (t.tent_color && !/^#[0-9A-Fa-f]{6}$/.test(t.tent_color)) return "That color doesn't look right.";
  if (t.tent_scheme && !SCHEMES.some((x) => x.key === t.tent_scheme)) return "Pick a color scheme.";
  if (t.tent_font && !FONTS.some((x) => x.key === t.tent_font)) return "Pick a font.";

  const supabase = await createClient();
  // the poster row might not exist yet, so upsert. poster columns keep their defaults
  const { error } = await supabase.from("poster_designs").upsert(
    {
      shop_id: shop.id,
      tent_headline: t.tent_headline?.trim().slice(0, 60) || null,
      tent_back: t.tent_back?.trim().slice(0, 60) || null,
      tent_cta: t.tent_cta?.trim().slice(0, 40) || null,
      tent_color: t.tent_color,
      tent_scheme: t.tent_scheme,
      tent_font: t.tent_font,
      tent_steps: t.tent_steps,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "shop_id" },
  );
  if (error) return error.message;
  revalidatePath("/business/settings");
  return null;
}
