import { FONTS, palette, ordinal, type FontKey, type PosterDesign, type SchemeKey } from "@/lib/posters/poster";
import type { Half } from "@/components/posters/tent-art";
import type { PosterInfo } from "@/components/posters/poster-art";

// the tents' own design. null anywhere = use what the poster studio has
export type TentDesign = {
  tent_headline: string | null;
  tent_back: string | null;
  tent_cta: string | null;
  tent_color: string | null;
  tent_scheme: SchemeKey | null;
  tent_font: FontKey | null;
  tent_steps: boolean;
};

export const DEFAULT_TENT: TentDesign = {
  tent_headline: null,
  tent_back: null,
  tent_cta: null,
  tent_color: null,
  tent_scheme: null,
  tent_font: null,
  tent_steps: true,
};

export type Program = { points: boolean; perDollar: number; levels: { points: number; name: string }[] };

// ideas for the back line, from the real reward so they stay true
export function backPresets(info: PosterInfo, p: Program) {
  const first = p.levels[0];
  if (p.points) {
    return [
      first ? `${first.points} points = ${first.name.replace(/\.$/, "").toLowerCase()}.` : "Earn points every visit.",
      `Earn ${p.perDollar} point${p.perDollar === 1 ? "" : "s"} per $1.`,
      "Rewards for regulars.",
    ];
  }
  const r = info.reward ? info.reward.replace(/\.$/, "").toLowerCase() : "a reward";
  return [`Your ${ordinal(info.stamps)} visit is on us.`, `${info.stamps} stamps = ${r}.`, "Rewards for regulars."];
}

// everything one tent needs to draw, tent settings first, poster settings as the fallback
export function tentHalf(poster: PosterDesign, tent: TentDesign, info: PosterInfo, p: Program): Half {
  const font = FONTS.find((f) => f.key === (tent.tent_font ?? poster.font)) ?? FONTS[0];
  return {
    name: info.shopName,
    pal: palette(tent.tent_color ?? poster.color ?? info.cardColor, tent.tent_scheme ?? poster.scheme),
    font: font.css,
    weight: font.weight,
    scale: font.scale,
    headline: tent.tent_headline || info.headline,
    cta: tent.tent_cta || info.cta,
    back: tent.tent_back || backPresets(info, p)[0],
    steps: tent.tent_steps,
    stamps: info.stamps,
    reward: info.reward,
    points: p.points,
    perDollar: p.perDollar,
    levels: p.levels,
    qr: info.qr,
  };
}
