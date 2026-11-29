import "server-only";
import { createClient } from "@/lib/supabase/server";
import { joinLink, qrSvg } from "@/lib/join-link";
import { DEFAULT_DESIGN, headlinePresets, type PosterDesign } from "@/lib/poster";
import type { PosterInfo } from "@/components/poster-art";

// the saved design plus everything needed to draw it
export async function getPosterData(shopId: string) {
  const supabase = await createClient();
  const [{ data: row }, { data: shop }, { data: program }, url] = await Promise.all([
    supabase.from("poster_designs").select("*").eq("shop_id", shopId).maybeSingle(),
    supabase.from("shops").select("name, color_hex").eq("id", shopId).single(),
    supabase.from("stamp_programs").select("stamps_needed, reward").eq("shop_id", shopId).maybeSingle(),
    joinLink(shopId),
  ]);

  const design: PosterDesign = row
    ? {
        style: row.style as PosterDesign["style"],
        headline: row.headline,
        cta: row.cta,
        color: row.color,
        scheme: row.scheme as PosterDesign["scheme"],
        font: row.font as PosterDesign["font"],
        size: row.size as PosterDesign["size"],
        width_in: row.width_in,
        height_in: row.height_in,
        upload_path: row.upload_path,
        qr_spot: row.qr_spot,
        qr_size: row.qr_size,
        qr_frame: row.qr_frame,
      }
    : DEFAULT_DESIGN;

  // private bucket, so hand out a short lived link to the uploaded art
  let uploadUrl: string | null = null;
  if (design.upload_path) {
    const { data } = await supabase.storage.from("posters").createSignedUrl(design.upload_path, 60 * 60);
    uploadUrl = data?.signedUrl ?? null;
  }

  const stamps = program?.stamps_needed ?? 10;
  const reward = program?.reward ?? "";
  const presets = headlinePresets(stamps, reward);
  const info: PosterInfo = {
    shopName: shop?.name ?? "Your shop",
    cardColor: shop?.color_hex ?? "#E9C9B4",
    stamps,
    reward,
    headline: design.headline || presets[0],
    cta: design.cta || "Scan to join",
    qr: await qrSvg(url),
    uploadUrl,
  };
  return { design, info, presets, joinUrl: url };
}
