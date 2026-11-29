import { Gift, ScanLine, Stamp } from "lucide-react";
import type { Palette } from "@/lib/posters/poster";

// one table tent: the front (scan side) and the back (reward pitch). no hooks, so the
// tents editor (browser) and the print page (server) draw exactly the same thing

export type Half = {
  name: string;
  pal: Palette;
  font: string;
  weight: number;
  scale: number;
  headline: string;
  cta: string;
  stamps: number;
  reward: string;
  points: boolean;
  perDollar: number;
  levels: { points: number; name: string }[];
  qr: string;
  back: string; // the big line on the back
  steps: boolean; // show the 3 little steps
};

// front: your headline, call to action and the qr, in your poster colors
export function TentHalf(h: Half) {
  return (
    <div className="m-[0.18in] flex h-[calc(100%-0.36in)] items-center gap-[0.2in] rounded-[14px] px-[0.25in]" style={{ background: h.pal.bg, color: h.pal.ink }}>
      <div className="flex min-w-0 flex-1 flex-col gap-[0.08in]">
        <span className="text-[9px] font-bold uppercase tracking-[0.14em] opacity-75">{h.name} rewards</span>
        <span className="leading-[1.08]" style={{ fontFamily: h.font, fontWeight: h.weight, fontSize: 21 * h.scale, letterSpacing: -0.4 }}>{h.headline}</span>
        <span className="text-[10px] font-bold">{h.cta}</span>
        <span className="text-[8.5px] font-semibold opacity-70">Free · takes 10 seconds</span>
      </div>
      <div className="shrink-0 rounded-[10px] bg-white p-[0.07in]">
        <div className="size-[1.35in] [&_svg]:size-full" dangerouslySetInnerHTML={{ __html: h.qr }} />
      </div>
    </div>
  );
}

// back: what you get and how easy it is, in your accent color. sells it before they pick up a phone
export function RewardHalf(h: Half) {
  const accent = h.pal.accent;
  const n = Math.min(h.stamps, 12);
  const steps = [
    { icon: ScanLine, text: "Scan the code" },
    { icon: Stamp, text: h.points ? `Earn ${h.perDollar} point${h.perDollar === 1 ? "" : "s"} per $1` : "Get a stamp each visit" },
    { icon: Gift, text: h.points ? "Pick a reward from the ladder" : h.reward ? `Enjoy your ${h.reward.toLowerCase()}` : "Enjoy your reward" },
  ];
  return (
    <div className="m-[0.18in] flex h-[calc(100%-0.36in)] flex-col justify-center gap-[0.12in] rounded-[14px] border-2 bg-white px-[0.25in] text-ink" style={{ borderColor: accent }}>
      <span className="text-[9px] font-bold uppercase tracking-[0.14em] text-muted">{h.name}</span>
      <span className="leading-[1.08]" style={{ fontFamily: h.font, fontWeight: h.weight, fontSize: 20 * h.scale, letterSpacing: -0.4 }}>
        {h.back}
      </span>
      {h.points ? (
        // the reward ladder as a bar with checkpoints
        <div className="relative h-[16px]">
          <span className="absolute inset-x-0 top-[5px] h-[6px] rounded-full" style={{ background: accent, opacity: 0.25 }} />
          <span className="absolute left-0 top-[5px] h-[6px] w-[35%] rounded-full" style={{ background: accent }} />
          {h.levels.map((l) => (
            <span
              key={l.points}
              className="absolute top-0 size-[16px] -translate-x-1/2 rounded-full border-2 bg-white"
              style={{ borderColor: accent, left: `clamp(8px, ${(l.points / (h.levels.at(-1)?.points ?? 1)) * 100}%, calc(100% - 8px))` }}
            />
          ))}
        </div>
      ) : (
        // a little stamp card with the last spot as the prize
        <div className="flex items-center gap-[4px]">
          {Array.from({ length: n }, (_, i) =>
            i === n - 1 ? (
              <span key={i} className="flex size-[17px] items-center justify-center rounded-full" style={{ background: accent, color: h.pal.accentInk }}>
                <Gift className="size-[10px]" strokeWidth={2.5} aria-hidden />
              </span>
            ) : (
              <span key={i} className="size-[17px] rounded-full" style={{ background: i < 3 ? accent : "transparent", border: `1.5px solid ${accent}` }} />
            ),
          )}
        </div>
      )}
      {h.steps && (
      <div className="flex gap-[0.12in]">
        {steps.map((st, i) => {
          const Icon = st.icon;
          return (
            <span key={i} className="flex min-w-0 flex-1 flex-col gap-[3px] text-[8.5px] font-semibold leading-tight text-ink-soft">
              <Icon className="size-[13px] text-ink" aria-hidden />
              {st.text}
            </span>
          );
        })}
      </div>
      )}
      <span className="text-[8.5px] font-semibold text-muted">Scan the code on the other side to start</span>
    </div>
  );
}
