// everything the poster studio, the settings preview and the print page agree on.
// no server-only stuff in here, the studio uses it in the browser too

export const STYLES = [
  { key: "stack", name: "The Stack", sub: "Tapstack’s own", why: "Your card, fanned out like it sits in their phone. Our signature look." },
  { key: "receipt", name: "Receipt", sub: "Itemized visits", why: "A thermal receipt where the last line is free. Funny, and people read every line." },
  { key: "ticket", name: "Ticket", sub: "Admit one", why: "A perforated pass with the QR as the stub. Feels like a prize." },
  { key: "swiss", name: "Swiss", sub: "Grid + giant number", why: "Strict grid, one huge number, one color block. Gallery-clean." },
  { key: "board", name: "Boarding pass", sub: "1st sip → free", why: "From the first visit to a free one. Flight, gate, seat, and the QR as the barcode." },
  { key: "facts", name: "Loyalty Facts", sub: "Nutrition label", why: "Your program as a nutrition label. % Daily Joy included. People stop to read it." },
  { key: "flap", name: "Split-flap", sub: "Departures board", why: "An airport flip board counting down to the next free one. Clean and mechanical." },
  { key: "notif", name: "Notification", sub: "The app moment", why: "The “your reward is ready” notification, blown up to poster size." },
  { key: "own", name: "Upload your own", sub: "Your art + our QR", why: "Have a designer or a Canva poster already? Upload it and we place your live QR." },
] as const;
export type StyleKey = (typeof STYLES)[number]["key"];

// scale nudges fonts that run big or small so headlines fit the same space
export const FONTS = [
  { key: "grotesk", name: "Grotesk", css: "var(--font-bricolage), sans-serif", weight: 800, scale: 1 },
  { key: "clean", name: "Clean", css: "var(--font-inter), sans-serif", weight: 800, scale: 1 },
  { key: "space", name: "Space", css: "var(--font-space), sans-serif", weight: 700, scale: 1 },
  { key: "heavy", name: "Heavy", css: "var(--font-archivo), sans-serif", weight: 400, scale: 0.92 },
  { key: "condensed", name: "Condensed", css: "var(--font-bebas), sans-serif", weight: 400, scale: 1.3 },
  { key: "wide", name: "Wide", css: "var(--font-syne), sans-serif", weight: 800, scale: 0.9 },
  { key: "serif", name: "Serif", css: "var(--font-fraunces), serif", weight: 900, scale: 1 },
  { key: "elegant", name: "Elegant", css: "var(--font-playfair), serif", weight: 800, scale: 1 },
  { key: "display", name: "Display", css: "var(--font-dmserif), serif", weight: 400, scale: 1.05 },
  { key: "editorial", name: "Editorial", css: "var(--font-instrument), serif", weight: 400, scale: 1.15 },
  { key: "mono", name: "Mono", css: "var(--font-jetbrains), monospace", weight: 800, scale: 0.85 },
  { key: "script", name: "Script", css: "var(--font-caveat), cursive", weight: 700, scale: 1.2 },
  { key: "marker", name: "Marker", css: "var(--font-marker), cursive", weight: 400, scale: 0.95 },
  { key: "retro", name: "Retro", css: "var(--font-pacifico), cursive", weight: 400, scale: 0.85 },
] as const;
export type FontKey = (typeof FONTS)[number]["key"];

// a spectrum to pick from, plus any color with the picker. the card color always comes first
export const SWATCHES = [
  "#141A19", "#3A4442", "#8A8F8C", "#F1ECE2", "#FFFFFF",
  "#7A1F2B", "#C2362F", "#E8664A", "#F2A65A", "#F4D35E",
  "#2F4A3E", "#3F7A58", "#8DB580", "#B9C9A6", "#1F6F78",
  "#1F3FBF", "#4F7CCB", "#9BB7D4", "#4A2C45", "#9B5DE5",
  "#E07AA4", "#F3C4D0", "#B4532A", "#8A6232", "#E9C9B4",
];

// ---- color schemes: one base color becomes a full palette ----
export type Palette = { bg: string; ink: string; accent: string; accentInk: string };

export const SCHEMES = [
  { key: "bold", name: "Bold", sub: "Your color, full strength" },
  { key: "soft", name: "Soft", sub: "Light tint, deep text" },
  { key: "deep", name: "Deep", sub: "Dark shade, light text" },
  { key: "paper", name: "Paper", sub: "Warm paper, color accents" },
  { key: "pop", name: "Pop", sub: "Adds a complementary color" },
  { key: "duo", name: "Duotone", sub: "Two hues, softly mixed" },
] as const;
export type SchemeKey = (typeof SCHEMES)[number]["key"];

function hexToHsl(hex: string): [number, number, number] {
  const n = parseInt(hex.replace("#", ""), 16);
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l * 100];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s * 100, l * 100];
}
function hsl(h: number, s: number, l: number) {
  s /= 100; l /= 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1))))).toString(16).padStart(2, "0");
  return `#${f(0)}${f(8)}${f(4)}`.toUpperCase();
}
const contrast = (hex: string) => (isDarkHex(hex) ? "#FFFFFF" : "#1E2B2A");

export function palette(base: string, scheme: SchemeKey): Palette {
  const [h, s, l] = hexToHsl(base);
  const sat = Math.max(s, 8); // keep greys grey, but give them a hint of tone
  const deep = hsl(h, Math.min(sat, 45), 14);
  const tint = hsl(h, Math.min(sat, 55), 93);
  const comp = hsl((h + 180) % 360, Math.max(55, Math.min(sat, 80)), 55);
  const p = (bg: string, ink: string, accent: string): Palette => ({ bg, ink, accent, accentInk: contrast(accent) });
  switch (scheme) {
    case "soft": return p(tint, deep, l > 80 ? hsl(h, Math.max(sat, 40), 45) : base);
    case "deep": return p(deep, tint, l < 30 ? hsl(h, Math.max(sat, 50), 60) : base);
    case "paper": return p("#F4F1EA", "#1E2B2A", l > 85 ? hsl(h, Math.max(sat, 40), 40) : base);
    case "pop": return p(base, isDarkHex(base) ? "#FFFFFF" : deep, comp);
    case "duo": return p(hsl((h + 150) % 360, Math.min(sat, 45), 90), deep, base);
    default: return p(base, isDarkHex(base) ? "#FFFFFF" : deep, isDarkHex(base) ? tint : deep);
  }
}

// w x h in inches. digital ones print fine too, they're just sized for screens
export const SIZES = [
  { key: "letter", name: "Letter", sub: "8.5 × 11 in", w: 8.5, h: 11 },
  { key: "tabloid", name: "Tabloid", sub: "11 × 17 in", w: 11, h: 17 },
  { key: "a4", name: "A4", sub: "210 × 297 mm", w: 8.27, h: 11.69 },
  { key: "a3", name: "A3", sub: "297 × 420 mm", w: 11.69, h: 16.54 },
  { key: "window", name: "Window", sub: "18 × 24 in", w: 18, h: 24 },
  { key: "counter", name: "Counter card", sub: "5 × 7 in", w: 5, h: 7 },
  { key: "postcard", name: "Postcard", sub: "4 × 6 in", w: 4, h: 6 },
  { key: "igpost", name: "Instagram post", sub: "1080 × 1350", w: 4, h: 5 },
  { key: "story", name: "Story", sub: "1080 × 1920", w: 4.5, h: 8 },
  { key: "square", name: "Square", sub: "1080 × 1080", w: 6, h: 6 },
  { key: "landscape", name: "Landscape", sub: "11 × 8.5 in", w: 11, h: 8.5 },
  { key: "custom", name: "Custom", sub: "Any size", w: 0, h: 0 },
] as const;
export type SizeKey = (typeof SIZES)[number]["key"];

export const CTAS = ["Scan to join", "Point your camera here", "Free to join, takes 10 seconds", "Scan for your free card", "Tap your phone or scan", "Start earning today"];
export const QR_SPOTS = ["Top left", "Top center", "Top right", "Middle left", "Center", "Middle right", "Bottom left", "Bottom center", "Bottom right"];
export const QR_SIZES = [{ name: "Small", inches: 1.5 }, { name: "Medium", inches: 2 }, { name: "Large", inches: 3 }];
export const QR_FRAMES = ["White card + label", "White card", "No frame"];

export type PosterDesign = {
  style: StyleKey;
  headline: string | null; // null = first preset
  cta: string | null; // null = "Scan to join"
  color: string | null; // null = the card color
  scheme: SchemeKey;
  font: FontKey;
  size: SizeKey;
  width_in: number | null;
  height_in: number | null;
  upload_path: string | null;
  qr_spot: number;
  qr_size: number;
  qr_frame: number;
};

export const DEFAULT_DESIGN: PosterDesign = {
  style: "stack",
  headline: null,
  cta: null,
  color: null,
  scheme: "bold",
  font: "grotesk",
  size: "letter",
  width_in: null,
  height_in: null,
  upload_path: null,
  qr_spot: 8,
  qr_size: 1,
  qr_frame: 0,
};

export function ordinal(n: number) {
  const s = n % 100;
  if (s >= 11 && s <= 13) return `${n}th`;
  return `${n}${({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] ?? "th"}`;
}

// headline ideas, the first two come from the shop's real reward so they stay true
export function headlinePresets(stamps: number, reward: string, points?: { perDollar: number; first: { points: number; name: string } | null }) {
  const r = reward.trim() ? reward.trim().replace(/\.$/, "").toLowerCase() : "a reward";
  // points shops talk in points, never "your 50th visit"
  if (points) {
    const f = points.first;
    return [
      f ? `${f.points} points = ${f.name.replace(/\.$/, "").toLowerCase()}.` : "Earn points every visit.",
      `Earn ${points.perDollar} point${points.perDollar === 1 ? "" : "s"} per $1.`,
      "Regulars get rewarded.",
      "Every visit counts.",
      "Points that pay off.",
    ];
  }
  return [`Your ${ordinal(stamps)} visit is on us.`, `${stamps} stamps = ${r}.`, "Regulars get rewarded.", "Every visit counts.", "Loyalty, stamped."];
}

// the size in inches, and the box we lay it out in (470 wide for portrait, 600 for landscape)
export function sizeOf(d: Pick<PosterDesign, "size" | "width_in" | "height_in">) {
  const s = SIZES.find((x) => x.key === d.size) ?? SIZES[0];
  const w = s.key === "custom" ? clampIn(d.width_in ?? 12) : s.w;
  const h = s.key === "custom" ? clampIn(d.height_in ?? 18) : s.h;
  const baseW = h >= w ? 470 : 600;
  const baseH = Math.round((baseW * h) / w);
  return { w, h, baseW, baseH, label: s.key === "custom" ? `${w} × ${h} in` : `${s.name} · ${s.sub}` };
}
const clampIn = (n: number) => Math.min(48, Math.max(3, Number(n) || 12));

export function isDarkHex(hex: string) {
  const n = parseInt(hex.replace("#", ""), 16);
  return ((n >> 16) & 255) * 0.299 + ((n >> 8) & 255) * 0.587 + (n & 255) * 0.114 < 150;
}
