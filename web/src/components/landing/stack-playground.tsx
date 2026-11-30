"use client";

import { useEffect, useRef, useState } from "react";
import { Camera } from "lucide-react";

// pretend shops for the landing page. made up names, not real businesses
type Rung = { pts: number; name: string };
type Shop = {
  name: string;
  color: string;
  kind: "stamps" | "points";
  have: number;
  need?: number; // stamp cards: stamps for the reward
  ladder?: Rung[]; // points cards: rewards at each point level
  offer: [mark: string, title: string, when: string];
  paper?: boolean;
};

// half stamp cards, half points with a reward ladder
const SHOPS: Shop[] = [
  { name: "Tide Tea", color: "#C96F4A", kind: "points", have: 260, ladder: [{ pts: 100, name: "Free topping" }, { pts: 200, name: "Free drink" }, { pts: 400, name: "Free combo" }], offer: ["1+1", "Buy 1 get 1 boba", "today until 5 PM"] },
  { name: "Maple Roll", color: "#5B7DB1", kind: "points", have: 320, ladder: [{ pts: 150, name: "Free miso" }, { pts: 300, name: "Free roll" }, { pts: 600, name: "Free omakase" }], offer: ["15%", "15% off your next roll", "this week"] },
  { name: "Juniper Coffee", color: "#4E7A62", kind: "stamps", have: 7, need: 10, offer: ["2x", "2x stamps this weekend", "Sat–Sun"] },
  { name: "Pho Corner", color: "#B9667A", kind: "stamps", have: 9, need: 10, offer: ["2x", "Birthday week: 2x stamps", "your birthday week"] },
  { name: "Sunny Bakery", color: "#B8892F", kind: "stamps", have: 3, need: 8, offer: ["+", "Free egg tart with any drink", "mornings"] },
  { name: "Morning Pour", color: "#8A6A9E", kind: "points", have: 140, ladder: [{ pts: 75, name: "Free espresso shot" }, { pts: 150, name: "Free latte" }, { pts: 300, name: "Bag of beans" }], offer: ["2x", "Quiet hours 2x, 2–4 PM", "Mon–Fri"] },
  { name: "Lotus Boba", color: "#4E8F92", kind: "stamps", have: 2, need: 10, offer: ["$2", "$2 off a large", "weekdays"] },
  { name: "Sweet Loaf", color: "#C2873E", kind: "points", have: 90, ladder: [{ pts: 60, name: "Free cookie" }, { pts: 150, name: "Free loaf" }, { pts: 300, name: "Whole cake" }], offer: ["+", "Free cookie over $10", "all week"] },
];
const PAPER: Shop = { name: "Bean There", color: "#6E9A7A", kind: "stamps", have: 6, need: 10, offer: ["+", "Free pastry on your 5th visit", "anytime"], paper: true };

// can they redeem something right now? stamps: card full. points: past the first rung
const isReady = (c: Shop) => (c.kind === "stamps" ? c.have >= (c.need ?? 0) : c.have >= (c.ladder?.[0].pts ?? Infinity));
const unlocked = (c: Shop) => (c.ladder ?? []).filter((r) => c.have >= r.pts);
const nextRung = (c: Shop) => (c.ladder ?? []).find((r) => c.have < r.pts);

// tap shops, watch their cards drop into the phone. all pretend, nothing is saved
export function StackPlayground() {
  const [on, setOn] = useState<number[]>([]);
  const [paper, setPaper] = useState(false);
  const [scanning, setScanning] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const toggle = (i: number) => setOn((o) => (o.includes(i) ? o.filter((j) => j !== i) : [...o, i]));
  const scan = () => {
    if (paper || scanning) return;
    setScanning(true);
    timer.current = setTimeout(() => {
      setScanning(false);
      setPaper(true);
    }, 1800);
  };

  const picked = [...on.map((i) => SHOPS[i]), ...(paper ? [PAPER] : [])];
  const shown = picked.slice(-4);
  const points = picked.reduce((a, c) => a + (c.kind === "points" ? c.have : 0), 0);
  const ready = picked.filter(isReady).length;
  const offers = picked.slice(-3).reverse();

  return (
    <div className="relative mx-4 mt-14 overflow-hidden rounded-[32px] bg-[#FAF7F4] md:mx-12">
      {/* soft color wash behind everything */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-80 blur-[30px]"
        style={{
          background:
            "radial-gradient(40% 50% at 50% 50%,#FCDCC6,transparent 70%),radial-gradient(30% 40% at 85% 30%,#D7E0DD,transparent 70%),radial-gradient(30% 40% at 15% 70%,#F8CBB8,transparent 70%)",
        }}
      />
      <div className="relative grid gap-10 px-6 py-10 lg:grid-cols-[330px_1fr_330px] lg:px-11 lg:py-12">
        {/* pick shops */}
        <div className="ld-in flex flex-col gap-3" style={{ animationDelay: "1.25s" }}>
          <h3 className="font-display text-[26px] font-extrabold leading-tight tracking-tight">Where do you go?</h3>
          <p className="-mt-1 text-sm text-[#6E6E73]">Tap the places you visit. Watch them stack.</p>
          <div className="grid grid-cols-2 gap-2">
            {SHOPS.map((s, i) => {
              const sel = on.includes(i);
              return (
                <button
                  key={s.name}
                  type="button"
                  aria-pressed={sel}
                  onClick={() => toggle(i)}
                  className={`flex h-12 items-center gap-2.5 rounded-[14px] border-[1.5px] px-3 text-left text-[13px] font-bold transition-colors ${
                    sel ? "border-[#1D1D1F] bg-[#1D1D1F] text-white" : "border-[#EAE4DE] bg-white hover:border-[#1D1D1F]"
                  }`}
                >
                  <span className="size-[22px] shrink-0 rounded-[7px]" style={{ background: s.color }} />
                  {s.name}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={scan}
            disabled={paper}
            className="mt-1.5 flex items-center gap-3 rounded-2xl border-[1.5px] border-dashed border-[#E0B9A6] bg-[#FFF8F4] p-3.5 text-left disabled:opacity-60"
          >
            <span className="flex size-10 items-center justify-center rounded-xl bg-[#F8CBB8] text-[#8A3B26]">
              <Camera className="size-5" aria-hidden />
            </span>
            <span>
              <b className="block text-sm">{paper ? "Paper card added" : "Scan a paper punch card"}</b>
              <span className="text-xs text-[#86868B]">Your stamps come with it</span>
            </span>
          </button>
        </div>

        {/* the phone */}
        <div className="ld-in flex justify-center" style={{ animationDelay: "1.15s" }}>
          <div className="relative h-[600px] w-[290px] rounded-[50px] bg-[#1D1D1F] p-2.5 shadow-[0_0_0_2px_#3A3A3C,0_60px_100px_-20px_rgba(0,0,0,0.4)]">
            <span className="absolute left-1/2 top-[22px] z-10 h-6 w-[84px] -translate-x-1/2 rounded-full bg-black" />
            <div className="relative h-full w-full overflow-hidden rounded-[42px] bg-[#F6F5F1] px-4 pb-4 pt-14">
              <p className="mx-1 mb-2.5 font-display text-[22px] font-extrabold">Your stack</p>
              <div className="mb-3.5 grid grid-cols-3 gap-1.5" aria-live="polite">
                {[
                  [picked.length, "cards"],
                  [points, "points"],
                  [ready, "ready now"],
                ].map(([v, l]) => (
                  <div key={l} className="rounded-xl bg-white px-2.5 py-2 shadow-[0_0_0_1px_rgba(0,0,0,0.04)]">
                    <b className="block font-display text-xl font-extrabold">{v}</b>
                    <span className="text-[10px] text-[#86868B]">{l}</span>
                  </div>
                ))}
              </div>
              <div className="relative h-[400px]">
                {picked.length === 0 && (
                  <div className="absolute inset-x-2 top-24 flex flex-col items-center gap-2 text-center text-[13px] text-[#86868B]">
                    <b className="font-display text-lg text-[#1D1D1F]">No cards yet</b>
                    Tap a shop, or scan a paper card.
                  </div>
                )}
                {shown.map((c, i) => (
                  <div
                    key={c.name}
                    className="ld-drop absolute inset-x-0 h-[150px] rounded-[20px] px-4 py-3.5 text-white shadow-[0_-6px_18px_-6px_rgba(0,0,0,0.25)] transition-[top] duration-500"
                    style={{ background: c.color, top: i * 70, zIndex: i + 1 }}
                  >
                    <div className="flex items-center justify-between">
                      <b className="font-display text-base font-extrabold">{c.name}</b>
                      {isReady(c) && (
                        <span className="rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-extrabold text-[#1D1D1F]">
                          {c.kind === "points" ? `${unlocked(c).at(-1)?.name} ready` : "Reward ready"}
                        </span>
                      )}
                    </div>
                    {c.kind === "stamps" ? (
                      <>
                        <p className="mt-0.5 text-[10.5px] opacity-85">
                          {c.paper ? "Moved from a paper card · 6 stamps" : `${c.have} of ${c.need} stamps`}
                        </p>
                        <div className="mt-3 flex flex-wrap gap-[5px]">
                          {Array.from({ length: c.need ?? 0 }, (_, k) => (
                            <span key={k} className={`size-3.5 rounded-full border-2 ${k < c.have ? "border-white bg-white" : "border-white/60"}`} />
                          ))}
                        </div>
                      </>
                    ) : (
                      <PointsLadder c={c} />
                    )}
                  </div>
                ))}
              </div>
              {scanning && (
                <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3.5 rounded-[42px] bg-[#141A19]/90 text-[#F1ECE2]">
                  <div
                    className="relative h-[120px] w-[200px] overflow-hidden rounded-xl bg-[#FBF6EC]"
                    style={{ backgroundImage: "radial-gradient(circle,#C9583F 8px,transparent 9px)", backgroundSize: "34px 34px", backgroundPosition: "12px 40px" }}
                  >
                    <span className="absolute left-3 top-2.5 font-mono text-[9px] font-bold text-[#7A6A50]">BEAN THERE · 10 = free coffee</span>
                    <span className="ld-scan absolute inset-x-0 h-0.5 bg-[#E07F50] shadow-[0_0_12px_#E07F50]" />
                  </div>
                  <b className="text-sm">Reading your card…</b>
                  <span className="text-[11px] text-[#B7C3BE]">on your phone, nothing uploaded</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* offers from every shop */}
        <div className="ld-in flex flex-col gap-2.5" style={{ animationDelay: "1.35s" }}>
          <h3 className="font-display text-[26px] font-extrabold leading-tight tracking-tight">Offers for you</h3>
          <p className="-mt-1 mb-1 text-sm text-[#6E6E73]">From every shop in your stack, in one place.</p>
          {offers.length === 0 && <p className="py-2 text-[13px] text-[#AEAEB2]">Add a shop to see its offers.</p>}
          {offers.map((c) => (
            <div key={c.name} className="ld-slide flex items-center gap-3 rounded-2xl bg-white/90 px-3.5 py-3 shadow-[0_12px_30px_-12px_rgba(50,30,20,0.2),0_0_0_1px_rgba(0,0,0,0.04)]">
              <span className="flex size-[38px] shrink-0 items-center justify-center rounded-[11px] text-xs font-extrabold text-white" style={{ background: c.color }}>
                {c.offer[0]}
              </span>
              <span>
                <b className="block text-sm">{c.offer[1]}</b>
                <span className="text-xs text-[#86868B]">
                  {c.name} · {c.offer[2]}
                </span>
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* space is always saved for this bar, so the box never changes size when it shows up */}
      <div className="relative z-10 mb-7 flex h-[58px] justify-center" aria-live="polite">
        <div
          className={`flex w-fit items-center gap-3.5 rounded-full bg-white/90 py-2.5 pl-5 pr-2.5 text-[15px] font-semibold shadow-[0_20px_50px_-10px_rgba(50,30,20,0.25),0_0_0_1px_rgba(0,0,0,0.05)] backdrop-blur-xl transition-all duration-500 ease-[cubic-bezier(.2,.7,.2,1)] ${
            picked.length >= 3 ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-3 opacity-0"
          }`}
        >
          {ready ? `${ready} reward${ready > 1 ? "s" : ""} ready across ${picked.length} shops` : `${picked.length} shops, one stack`}
          <span className="rounded-full bg-[#1D1D1F] px-4 py-2.5 text-[13px] text-white">iPhone app coming soon</span>
        </div>
      </div>
    </div>
  );
}

// points card: a bar to the top reward, with a dot at each rung on the way
function PointsLadder({ c }: { c: Shop }) {
  const ladder = c.ladder ?? [];
  const top = ladder.at(-1)?.pts ?? 1;
  const next = nextRung(c);
  return (
    <>
      <p className="mt-0.5 text-[10.5px] opacity-85">
        <b className="text-[13px]">{c.have}</b> pts{next ? ` · ${next.pts - c.have} to ${next.name.toLowerCase()}` : " · every reward unlocked"}
      </p>
      <div className="relative mx-1.5 mt-5 h-2 rounded-full bg-white/30">
        <span className="absolute inset-y-0 left-0 rounded-full bg-white" style={{ width: `${Math.min(100, (c.have / top) * 100)}%` }} />
        {ladder.map((r) => (
          <span
            key={r.pts}
            title={`${r.name} at ${r.pts}`}
            className="absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2"
            style={{ left: `${(r.pts / top) * 100}%`, borderColor: c.have >= r.pts ? "#fff" : "rgba(255,255,255,.7)", background: c.have >= r.pts ? "#fff" : c.color }}
          />
        ))}
      </div>
      {/* point labels sit under their own dot */}
      <div className="relative mx-1.5 mt-2 h-3 text-[9px] font-semibold opacity-80">
        {ladder.map((r, i) => (
          <span
            key={r.pts}
            className={`absolute ${i === ladder.length - 1 ? "-translate-x-full" : "-translate-x-1/2"}`}
            style={{ left: `${(r.pts / top) * 100}%` }}
          >
            {r.pts}
          </span>
        ))}
      </div>
    </>
  );
}
