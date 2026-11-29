"use server";

import { revalidatePath } from "next/cache";
import { getCurrentShop } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { FONTS, SCHEMES, SIZES, STYLES, type PosterDesign } from "@/lib/posters/poster";

// saves the whole design. returns an error message or null
export async function savePoster(d: PosterDesign) {
  const shop = await getCurrentShop();
  if (shop.role === "staff") return "Only owners and managers can change the poster.";

  if (!STYLES.some((s) => s.key === d.style)) return "Pick a style.";
  if (!FONTS.some((f) => f.key === d.font)) return "Pick a font.";
  if (!SCHEMES.some((x) => x.key === d.scheme)) return "Pick a color scheme.";
  if (!SIZES.some((s) => s.key === d.size)) return "Pick a size.";
  const headline = d.headline?.trim().slice(0, 60) || null;
  const cta = d.cta?.trim().slice(0, 40) || null;
  if (d.color && !/^#[0-9A-Fa-f]{6}$/.test(d.color)) return "That color doesn't look right.";
  const custom = d.size === "custom";
  const inches = (n: number | null) => (n == null ? null : Math.min(48, Math.max(3, Math.round(Number(n) * 10) / 10)));
  // uploads only ever live in this shop's own folder
  if (d.upload_path && !d.upload_path.startsWith(`${shop.id}/`)) return "That upload doesn't belong to this shop.";

  const supabase = await createClient();
  const { error } = await supabase.from("poster_designs").upsert({
    shop_id: shop.id,
    style: d.style,
    headline,
    cta,
    color: d.color,
    scheme: d.scheme,
    font: d.font,
    size: d.size,
    width_in: custom ? inches(d.width_in ?? 12) : null,
    height_in: custom ? inches(d.height_in ?? 18) : null,
    upload_path: d.upload_path,
    qr_spot: Math.min(8, Math.max(0, Math.round(d.qr_spot))),
    qr_size: Math.min(2, Math.max(0, Math.round(d.qr_size))),
    qr_frame: Math.min(2, Math.max(0, Math.round(d.qr_frame))),
    updated_at: new Date().toISOString(),
  });
  if (error) return error.message;
  revalidatePath("/business/settings");
  return null;
}

// a fresh signed link for art that was just uploaded, so the preview can show it
export async function previewUpload(path: string) {
  const shop = await getCurrentShop();
  if (!path.startsWith(`${shop.id}/`)) return null;
  const supabase = await createClient();
  const { data } = await supabase.storage.from("posters").createSignedUrl(path, 60 * 60);
  return data?.signedUrl ?? null;
}
