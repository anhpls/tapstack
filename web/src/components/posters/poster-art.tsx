import type { CSSProperties, ReactNode } from "react";
import { Coffee, Gift } from "lucide-react";
import { FONTS, QR_SIZES, isDarkHex, palette, sizeOf, type Palette, type PosterDesign } from "@/lib/posters/poster";

// one poster, any style, any size. no hooks so the studio (browser) and the print page (server)
// both render the exact same thing. everything is laid out in a base box (470 wide) and
// the caller zooms it to screen or paper size

export type PosterInfo = {
  shopName: string;
  cardColor: string;
  stamps: number;
  reward: string;
  headline: string; // already resolved (custom or preset)
  cta: string;
  qr: string; // svg markup
  uploadUrl: string | null;
};

const MONO = "var(--font-jetbrains), monospace";
const GROT = "var(--font-bricolage), sans-serif";
const SANS = "var(--font-inter), sans-serif";

export function PosterArt({ design, info }: { design: PosterDesign; info: PosterInfo }) {
  const { baseW, baseH, w: wIn } = sizeOf(design);
  const pal = palette(design.color ?? info.cardColor, design.scheme);
  const f = FONTS.find((x) => x.key === design.font) ?? FONTS[0];
  // squat sizes (square, landscape) lay out taller and shrink to fit, so nothing collides
  const k = Math.min(1, baseH / 608);
  const t: T = { pal, font: f.css, weight: f.weight, scale: f.scale, info, design, baseW, wIn };

  const inner: CSSProperties = { position: "absolute", left: 0, top: 0, width: baseW / k, height: baseH / k, zoom: k };
  const own = design.style === "own";
  return (
    <div style={{ position: "relative", width: baseW, height: baseH, overflow: "hidden", background: own ? "#FFFFFF" : pal.bg, color: own ? "#1E2B2A" : pal.ink, fontFamily: SANS }}>
      {own ? <Own {...t} /> : <div style={inner}><Style {...t} /></div>}
    </div>
  );
}

type T = { pal: Palette; font: string; weight: number; scale: number; info: PosterInfo; design: PosterDesign; baseW: number; wIn: number };

// a real qr in a white box
function Qr({ svg, px, pad = 8, radius = 10, style }: { svg: string; px: number; pad?: number; radius?: number; style?: CSSProperties }) {
  return (
    <div style={{ padding: pad, borderRadius: radius, background: "#FFFFFF", flexShrink: 0, lineHeight: 0, ...style }}>
      <div style={{ width: px, height: px }} className="[&_svg]:size-full" dangerouslySetInnerHTML={{ __html: svg }} />
    </div>
  );
}

const fill: CSSProperties = { position: "absolute", inset: 0, boxSizing: "border-box", display: "flex", flexDirection: "column" };

function Style(t: T) {
  switch (t.design.style) {
    case "receipt": return <Receipt {...t} />;
    case "ticket": return <Ticket {...t} />;
    case "swiss": return <Swiss {...t} />;
    case "board": return <Board {...t} />;
    case "facts": return <Facts {...t} />;
    case "flap": return <Flap {...t} />;
    case "notif": return <Notif {...t} />;
    default: return <Stack {...t} />;
  }
}

function Headline({ t, size, style }: { t: T; size: number; style?: CSSProperties }) {
  const px = size * t.scale;
  return <span style={{ fontFamily: t.font, fontSize: px, fontWeight: t.weight, letterSpacing: t.design.font === "mono" || t.design.font === "condensed" ? 0 : -px / 32, lineHeight: 1.04, ...style }}>{t.info.headline}</span>;
}

function Stack(t: T) {
  const front = t.pal.accent;
  const frontInk = t.pal.accentInk;
  const ghost = (o: number) => `color-mix(in srgb, ${t.pal.ink} ${Math.round(o * 100)}%, transparent)`;
  const n = Math.min(t.info.stamps, 12);
  const card: CSSProperties = { position: "absolute", borderRadius: 18 };
  return (
    <div style={{ ...fill, padding: "40px 36px", justifyContent: "space-between", gap: 18 }}>
      <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: 2, textTransform: "uppercase", opacity: 0.6 }}>{t.info.shopName} · rewards</span>
      <div style={{ position: "relative", height: 230 }}>
        <span style={{ ...card, left: 50, right: 10, top: 0, height: 150, background: ghost(0.09), transform: "rotate(8deg)" }} />
        <span style={{ ...card, left: 24, right: 36, top: 26, height: 150, background: ghost(0.18), transform: "rotate(-4deg)", boxShadow: "0 10px 24px rgba(0,0,0,.15)" }} />
        <span style={{ ...card, left: 0, right: 60, top: 62, height: 160, background: front, color: frontInk, boxShadow: "0 14px 30px rgba(0,0,0,.22)", padding: "18px 20px", boxSizing: "border-box", display: "flex", flexDirection: "column", justifyContent: "space-between", transform: "rotate(-9deg)" }}>
          <span style={{ display: "flex", justifyContent: "space-between", fontSize: 17, fontWeight: 800 }}><span>{t.info.shopName}</span><span>{n - 1}/{n}</span></span>
          <span style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {Array.from({ length: n }, (_, i) => <span key={i} style={{ width: 17, height: 17, borderRadius: 99, background: "currentColor", opacity: i < n - 1 ? 1 : 0.3 }} />)}
          </span>
          <span style={{ fontFamily: MONO, fontSize: 11, opacity: 0.7 }}>TS-0042</span>
        </span>
      </div>
      <Headline t={t} size={46} />
      <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
        <Qr svg={t.info.qr} px={105} pad={9} radius={12} />
        <span style={{ fontSize: 16, fontWeight: 700, lineHeight: 1.3 }}>{t.info.cta}</span>
      </div>
    </div>
  );
}

function Receipt(t: T) {
  const n = t.info.stamps;
  const lines: [string, string][] = [[`VISIT 01`, "1 STAMP"], ["VISIT 02", "1 STAMP"], ["VISIT 03", "1 STAMP"], ["  ...", ""], [`VISIT ${String(n - 1).padStart(2, "0")}`, "1 STAMP"], [`VISIT ${String(n).padStart(2, "0")}`, "FREE"]];
  const teeth = Array.from({ length: 21 }, (_, i) => `${i * 5}% ${i % 2 ? "100%" : "calc(100% - 8px)"}`).reverse().join(",");
  return (
    <div style={{ ...fill, alignItems: "center", justifyContent: "center", padding: "30px 0" }}>
      <div style={{ width: 300, background: "#FFFFFF", color: "#1E2B2A", fontFamily: MONO, padding: "26px 24px 22px", boxSizing: "border-box", display: "flex", flexDirection: "column", gap: 12, boxShadow: "0 16px 30px rgba(0,0,0,.18)", clipPath: `polygon(0 0,100% 0,${teeth})` }}>
        <span style={{ textAlign: "center", fontSize: 15, fontWeight: 800, letterSpacing: 2 }}>{t.info.shopName.toUpperCase()}</span>
        <span style={{ textAlign: "center", fontSize: 10, color: "#6E7772" }}>LOYALTY RECEIPT · NO. 0042</span>
        <span style={{ borderTop: "1.5px dashed #1E2B2A" }} />
        {lines.map(([a, b], i) => (
          <span key={i} style={{ display: "flex", justifyContent: "space-between", fontSize: 12, fontWeight: i === 5 ? 800 : 400, whiteSpace: "pre" }}><span>{a}</span><span>{b}</span></span>
        ))}
        <span style={{ borderTop: "1.5px dashed #1E2B2A" }} />
        <span style={{ display: "flex", justifyContent: "space-between", fontSize: 15, fontWeight: 800 }}><span>TOTAL DUE</span><span>$0.00</span></span>
        <Headline t={t} size={22} style={{ textAlign: "center", marginTop: 4, color: "#1E2B2A" }} />
        <Qr svg={t.info.qr} px={105} pad={4} radius={0} style={{ alignSelf: "center" }} />
        <span style={{ textAlign: "center", fontSize: 11, fontWeight: 600 }}>{t.info.cta.toUpperCase()}</span>
        <span style={{ textAlign: "center", fontSize: 10, color: "#6E7772" }}>THANK YOU · COME AGAIN</span>
      </div>
    </div>
  );
}

function Ticket(t: T) {
  const tb = t.pal.accent;
  const ti = t.pal.accentInk;
  const bg = t.pal.bg;
  const hole = (side: "left" | "right"): CSSProperties => ({ position: "absolute", [side]: -12, top: -12, width: 22, height: 22, borderRadius: 99, background: bg });
  return (
    <div style={{ ...fill, padding: "36px 30px", justifyContent: "center", gap: 22 }}>
      <span style={{ fontFamily: GROT, fontSize: 15, fontWeight: 800, letterSpacing: 3, textTransform: "uppercase", textAlign: "center", opacity: 0.7 }}>One free pass, earned</span>
      <div style={{ display: "flex", flexDirection: "column", borderRadius: 18, background: tb, color: ti, boxShadow: "0 16px 34px rgba(0,0,0,.2)", overflow: "hidden" }}>
        <div style={{ padding: "24px 24px 20px", display: "flex", flexDirection: "column", gap: 12 }}>
          <span style={{ display: "flex", justifyContent: "space-between", fontFamily: MONO, fontSize: 11, fontWeight: 600, opacity: 0.7 }}><span>ADMIT ONE</span><span>№ TS-0042</span></span>
          <Headline t={t} size={40} />
          <span style={{ display: "flex", gap: 18, fontFamily: MONO, fontSize: 10, opacity: 0.75 }}>
            {[["VENUE", t.info.shopName.toUpperCase()], ["VALID", "EVERY VISIT"], ["SEAT", "ANY"]].map(([k, v]) => (
              <span key={k} style={{ display: "flex", flexDirection: "column" }}>{k}<b style={{ fontSize: 12 }}>{v}</b></span>
            ))}
          </span>
        </div>
        <div style={{ position: "relative", borderTop: `2px dashed ${ti}59` }}>
          <span style={hole("left")} />
          <span style={hole("right")} />
        </div>
        <div style={{ padding: "18px 24px 22px", display: "flex", alignItems: "center", gap: 16 }}>
          <Qr svg={t.info.qr} px={105} />
          <span style={{ display: "flex", flexDirection: "column", gap: 4 }}><span style={{ fontSize: 16, fontWeight: 800 }}>{t.info.cta}</span><span style={{ fontSize: 11, opacity: 0.7 }}>Keep this stub. It lives in your phone.</span></span>
        </div>
      </div>
    </div>
  );
}

function Swiss(t: T) {
  const accent = t.pal.accent;
  return (
    <div style={{ ...fill, padding: 30, display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gridTemplateRows: "auto 1fr auto", gap: 14 }}>
      <span style={{ gridColumn: "1 / 3", fontSize: 11, fontWeight: 700, lineHeight: 1.35 }}>{t.info.shopName}<br /><span style={{ fontWeight: 400, opacity: 0.7 }}>Loyalty program<br />Free to join</span></span>
      <span style={{ gridColumn: "3 / 4", fontSize: 11, lineHeight: 1.35, opacity: 0.8 }}>Collect<br />one stamp<br />per visit</span>
      <Qr svg={t.info.qr} px={74} pad={6} radius={0} style={{ gridColumn: "4 / 5", justifySelf: "end", alignSelf: "start" }} />
      <div style={{ gridColumn: "1 / 5", alignSelf: "end", display: "flex", alignItems: "flex-end", gap: 12 }}>
        <span style={{ fontSize: t.info.stamps >= 10 ? 250 : 300, fontWeight: 900, letterSpacing: -16, lineHeight: 0.78 }}>{t.info.stamps}</span>
        <span style={{ width: 70, height: 70, background: accent, marginBottom: 14 }} />
      </div>
      <Headline t={t} size={30} style={{ gridColumn: "1 / 4" }} />
      <span style={{ gridColumn: "4 / 5", alignSelf: "end", fontSize: 11, fontWeight: 700, lineHeight: 1.35 }}>{t.info.cta} ↗</span>
    </div>
  );
}

function Board(t: T) {
  const band = t.pal.accent;
  const bandInk = t.pal.accentInk;
  const end = (label: string, code: string, sub: string, right = false) => (
    <span style={{ display: "flex", flexDirection: "column", alignItems: right ? "flex-end" : "flex-start" }}>
      <span style={{ fontSize: 10, fontWeight: 700, color: "#6E7772", letterSpacing: 1 }}>{label}</span>
      <span style={{ fontFamily: GROT, fontSize: 50, fontWeight: 800, letterSpacing: -1, lineHeight: 1 }}>{code}</span>
      <span style={{ fontSize: 11, color: "#6E7772" }}>{sub}</span>
    </span>
  );
  return (
    <div style={{ ...fill, padding: "34px 28px", justifyContent: "center", gap: 20 }}>
      <Headline t={t} size={38} style={{ textAlign: "center" }} />
      <div style={{ borderRadius: 18, background: "#FFFFFF", color: "#1E2B2A", boxShadow: "0 16px 34px rgba(0,0,0,.18)", overflow: "hidden", display: "flex", flexDirection: "column" }}>
        <div style={{ padding: "12px 20px", background: band, color: bandInk, display: "flex", justifyContent: "space-between", fontSize: 11, fontWeight: 800, letterSpacing: 1.5 }}>
          <span>{t.info.shopName.toUpperCase()} AIR</span><span style={{ fontFamily: MONO }}>BOARDING PASS</span>
        </div>
        <div style={{ padding: "18px 20px 14px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          {end("FROM", "1ST", "First visit")}
          <span style={{ display: "flex", alignItems: "center", gap: 6, color: "#6E7772" }}>
            <span style={{ width: 34, borderTop: "2px dotted currentColor" }} /><Coffee size={22} color="#1E2B2A" /><span style={{ width: 34, borderTop: "2px dotted currentColor" }} />
          </span>
          {end("TO", "FRE", "Free reward", true)}
        </div>
        <div style={{ padding: "0 20px 16px", display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 10 }}>
          {[["FLIGHT", "TS0042"], ["GATE", "COUNTER"], ["STOPS", String(t.info.stamps)], ["CLASS", "REGULAR"]].map(([k, v]) => (
            <span key={k} style={{ display: "flex", flexDirection: "column", gap: 2 }}><span style={{ fontSize: 9, fontWeight: 700, color: "#6E7772", letterSpacing: 1 }}>{k}</span><span style={{ fontFamily: MONO, fontSize: 13, fontWeight: 800 }}>{v}</span></span>
          ))}
        </div>
        <div style={{ borderTop: "2px dashed #D5D9D2", padding: "14px 20px 18px", display: "flex", alignItems: "center", gap: 16 }}>
          <Qr svg={t.info.qr} px={105} pad={4} radius={0} />
          <span style={{ display: "flex", flexDirection: "column", gap: 4 }}><span style={{ fontSize: 16, fontWeight: 800 }}>{t.info.cta}</span><span style={{ fontSize: 11, color: "#6E7772" }}>Now boarding at the counter. Every visit.</span></span>
        </div>
      </div>
    </div>
  );
}

function Facts(t: T) {
  const rows: [string, string, string][] = [["Stamps", "per visit 1", `${Math.round(100 / t.info.stamps)}%`], ["Visits", `to free ${t.info.stamps}`, "100%"], ["Cost", "to join $0", "0%"], ["Signup", "time 10 sec", "1%"], ["Expiration", "never", "0%"]];
  const line = (w: number): CSSProperties => ({ borderBottom: `${w}px solid #111111` });
  return (
    <div style={{ ...fill, padding: "34px 30px", justifyContent: "space-between", gap: 16 }}>
      <Headline t={t} size={40} />
      <div style={{ display: "flex", gap: 16, alignItems: "flex-end" }}>
        <div style={{ flex: 1, background: "#FFFFFF", color: "#111111", border: "2px solid #111111", padding: "8px 10px", display: "flex", flexDirection: "column" }}>
          <span style={{ fontSize: 32, fontWeight: 900, letterSpacing: -1, lineHeight: 1 }}>Loyalty Facts</span>
          <span style={{ fontSize: 12, padding: "3px 0", ...line(1) }}>1 card per person</span>
          <span style={{ display: "flex", justifyContent: "space-between", fontSize: 14, fontWeight: 900, padding: "3px 0 4px", ...line(9) }}><span>Serving size</span><span>1 visit</span></span>
          <span style={{ fontSize: 10, fontWeight: 700, padding: "3px 0", ...line(1) }}>Amount per card</span>
          <span style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", padding: "2px 0", ...line(5) }}><span style={{ fontSize: 22, fontWeight: 900 }}>Free rewards</span><span style={{ fontSize: 30, fontWeight: 900 }}>1</span></span>
          <span style={{ alignSelf: "flex-end", fontSize: 10, fontWeight: 900, padding: "2px 0" }}>% Daily Joy*</span>
          {rows.map(([k, v, pct]) => (
            <span key={k} style={{ display: "flex", justifyContent: "space-between", fontSize: 12, borderTop: "1px solid #111111", padding: "3px 0" }}><span><b>{k}</b> {v}</span><b>{pct}</b></span>
          ))}
          <span style={{ borderTop: "5px solid #111111", fontSize: 9, paddingTop: 4, lineHeight: 1.3 }}>*Joy values based on one visit a day. Ingredients: you, {t.info.shopName}, a phone.</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}>
          <Qr svg={t.info.qr} px={105} radius={0} style={{ border: "2px solid #111111" }} />
          <span style={{ fontSize: 12, fontWeight: 800, textAlign: "center", maxWidth: 130, lineHeight: 1.25 }}>{t.info.cta}</span>
        </div>
      </div>
    </div>
  );
}

function Flap(t: T) {
  const pad = (s: string) => (s.toUpperCase() + " ".repeat(12)).slice(0, 12).split("");
  const rows: [string, string][] = [["NEXT REWARD", "#F1ECE2"], [`IN ${t.info.stamps} VISITS`, "#F1ECE2"], ["GATE COUNTER", "#F1ECE2"], ["STATUS  OPEN", isDarkHex(t.pal.accent) ? "#E9B44C" : t.pal.accent]];
  return (
    <div style={{ ...fill, padding: "36px 26px", justifyContent: "space-between", gap: 18 }}>
      <span style={{ display: "flex", justifyContent: "space-between", fontSize: 11, fontWeight: 800, letterSpacing: 2, opacity: 0.7 }}><span>{t.info.shopName.toUpperCase()}</span><span>ARRIVALS</span></span>
      <div style={{ padding: 14, borderRadius: 14, background: "#121615", display: "flex", flexDirection: "column", gap: 8, boxShadow: "inset 0 2px 0 rgba(255,255,255,.06), 0 16px 30px rgba(0,0,0,.25)" }}>
        {rows.map(([text, inkC], r) => (
          <div key={r} style={{ display: "flex", gap: 3 }}>
            {pad(text).map((c, i) => (
              <span key={i} style={{ position: "relative", width: 30, height: 42, borderRadius: 4, background: "#232A28", color: inkC, fontFamily: MONO, fontSize: 26, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
                {c}
                <span style={{ position: "absolute", left: 0, right: 0, top: "50%", borderTop: "1px solid #0B0E0D" }} />
              </span>
            ))}
          </div>
        ))}
      </div>
      <Headline t={t} size={36} />
      <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
        <Qr svg={t.info.qr} px={105} />
        <span style={{ display: "flex", flexDirection: "column", gap: 4 }}><span style={{ fontSize: 16, fontWeight: 800 }}>{t.info.cta}</span><span style={{ fontSize: 11, opacity: 0.7 }}>On time, every time you visit</span></span>
      </div>
    </div>
  );
}

function Notif(t: T) {
  const n = t.info.stamps;
  const items: [string, string, string, number, number][] = [
    ["now", "Your reward is ready", `${t.info.reward || "Your reward"}. Show this card at the counter.`, 1, 1],
    ["2d ago", `Stamp added · ${n - 1} of ${n}`, "One more visit to your reward.", 0.97, 0.85],
    ["1w ago", `Welcome to ${t.info.shopName}`, "Your card is in your stack.", 0.94, 0.65],
  ];
  return (
    <div style={{ ...fill, padding: "40px 28px", justifyContent: "space-between", gap: 18 }}>
      <span style={{ textAlign: "center", fontSize: 64, fontWeight: 300, letterSpacing: -2, lineHeight: 1, opacity: 0.9 }}>9:41</span>
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {items.map(([when, title, body, scale, op]) => (
          <div key={title} style={{ display: "flex", gap: 12, alignItems: "flex-start", padding: "13px 14px", borderRadius: 20, background: "rgba(255,255,255,.86)", color: "#1E2B2A", boxShadow: "0 8px 20px rgba(0,0,0,.12)", transform: `scale(${scale})`, opacity: op }}>
            <span style={{ width: 38, height: 38, flexShrink: 0, borderRadius: 10, background: "#1E2B2A", color: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center" }}><Gift size={18} /></span>
            <span style={{ flex: 1, display: "flex", flexDirection: "column", gap: 2 }}>
              <span style={{ display: "flex", justifyContent: "space-between", fontSize: 12, fontWeight: 700 }}><span>Tapstack · {t.info.shopName}</span><span style={{ fontWeight: 500, color: "#6E7772" }}>{when}</span></span>
              <span style={{ fontSize: 15, fontWeight: 700 }}>{title}</span>
              <span style={{ fontSize: 13, color: "#4E5A55" }}>{body}</span>
            </span>
          </div>
        ))}
      </div>
      <Headline t={t} size={40} style={{ textAlign: "center" }} />
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 16 }}>
        <Qr svg={t.info.qr} px={105} pad={8} radius={12} />
        <span style={{ fontSize: 16, fontWeight: 800, maxWidth: 170, lineHeight: 1.25 }}>{t.info.cta}. Get this on your phone.</span>
      </div>
    </div>
  );
}

// their own art with our qr placed on top. the qr is sized in real inches
function Own(t: T) {
  const pxPerIn = t.baseW / t.wIn;
  const qrPx = QR_SIZES[t.design.qr_size]?.inches * pxPerIn || 2 * pxPerIn;
  const frame = t.design.qr_frame;
  const m = Math.max(14, 0.35 * pxPerIn); // safe margin from the trim
  const spot = t.design.qr_spot;
  const col = spot % 3;
  const row = Math.floor(spot / 3);
  const pos: CSSProperties = {
    position: "absolute",
    ...(col === 0 ? { left: m } : col === 2 ? { right: m } : { left: "50%" }),
    ...(row === 0 ? { top: m } : row === 2 ? { bottom: m } : { top: "50%" }),
    transform: `translate(${col === 1 ? "-50%" : "0"}, ${row === 1 ? "-50%" : "0"})`,
  };
  let body: ReactNode;
  if (t.info.uploadUrl) {
    // eslint-disable-next-line @next/next/no-img-element -- signed storage url, next/image can't optimize it
    body = <img src={t.info.uploadUrl} alt="Your poster" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "contain" }} />;
  } else {
    body = (
      <div style={{ ...fill, alignItems: "center", justifyContent: "center", gap: 6, color: "#6E7772", textAlign: "center", padding: 40, background: "repeating-linear-gradient(45deg, #EDE7DA 0 18px, #F3EEE4 18px 36px)" }}>
        <span style={{ fontSize: 14, fontWeight: 700, color: "#1E2B2A" }}>Upload your design</span>
        <span style={{ fontSize: 12 }}>PNG or JPG · we place your real QR on top</span>
      </div>
    );
  }
  return (
    <>
      {body}
      <div style={{ ...pos, padding: frame === 2 ? 0 : qrPx * 0.08, borderRadius: frame === 2 ? 0 : qrPx * 0.1, background: frame === 2 ? "transparent" : "#FFFFFF", boxShadow: frame === 2 ? "none" : "0 6px 18px rgba(30,43,42,.2)", display: "flex", flexDirection: "column", alignItems: "center", gap: qrPx * 0.05 }}>
        <div style={{ width: qrPx, height: qrPx, background: frame === 2 ? "#FFFFFF" : "transparent" }} className="[&_svg]:size-full" dangerouslySetInnerHTML={{ __html: t.info.qr }} />
        {frame === 0 && <span style={{ fontSize: Math.max(9, qrPx * 0.11), fontWeight: 800, color: "#1E2B2A" }}>{t.info.cta}</span>}
      </div>
    </>
  );
}

