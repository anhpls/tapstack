import "server-only";
import { createClient } from "@/lib/supabase/server";
import { joinLink, qrSvg } from "@/lib/posters/join-link";
import { DEFAULT_DESIGN, headlinePresets, type PosterDesign } from "@/lib/posters/poster";
import { DEFAULT_TENT, type Program, type TentDesign } from "@/lib/posters/tent";
import type { PosterInfo } from "@/components/posters/poster-art";

// the saved design plus everything needed to draw it
export async function getPosterData(shopId: string) {
  const supabase = await createClient();
  const [{ data: row }, { data: shop }, { data: program_ }, url] = await Promise.all([
    supabase.from("poster_designs").select("*").eq("shop_id", shopId).maybeSingle(),
    supabase.from("shops").select("name, color_hex").eq("id", shopId).single(),
    supabase.from("stamp_programs").select("stamps_needed, reward, earn_type, points_per_dollar").eq("shop_id", shopId).maybeSingle(),
    joinLink(shopId),
  ]);
  const { data: levels } = program_?.earn_type === "spend"
    ? await supabase.from("reward_levels").select("points, name").eq("shop_id", shopId).order("points")
    : { data: [] as { points: number; name: string }[] };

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

  const stamps = program_?.stamps_needed ?? 10;
  const reward = program_?.reward ?? "";
  const presets = headlinePresets(
    stamps,
    reward,
    program_?.earn_type === "spend" ? { perDollar: program_.points_per_dollar ?? 1, first: levels?.[0] ?? null } : undefined,
  );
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
  const r = row as (typeof row & Partial<TentDesign>) | null;
  const tent: TentDesign = r
    ? {
        tent_headline: r.tent_headline ?? null,
        tent_back: r.tent_back ?? null,
        tent_cta: r.tent_cta ?? null,
        tent_color: r.tent_color ?? null,
        tent_scheme: (r.tent_scheme ?? null) as TentDesign["tent_scheme"],
        tent_font: (r.tent_font ?? null) as TentDesign["tent_font"],
        tent_steps: r.tent_steps ?? true,
      }
    : DEFAULT_TENT;
  const program: Program = { points: program_?.earn_type === "spend", perDollar: program_?.points_per_dollar ?? 1, levels: levels ?? [] };
  return { design, info, presets, joinUrl: url, tent, program };
}
