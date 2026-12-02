import { isDark } from "@/lib/utils/color";
import { footer, isReady, type WalletCard } from "@/lib/wallet/types";

const NAVY = "#1F2433";
const SOURCE_LABEL = { tapstack: "● Live on Tapstack", paper: "Paper card · pending", program: "Your other card" } as const;

// the ios card on the web: 1.75 shape, shop color, studio sheen, bright edge, two shadows
export function WalletCardView({ c, className = "", shine = false }: { c: WalletCard; className?: string; shine?: boolean }) {
  const ink = isDark(c.color) ? "#FFFFFF" : NAVY;
  const faint = ink === "#FFFFFF" ? "rgba(255,255,255,.22)" : "rgba(31,36,51,.2)";
  const top = c.levels.at(-1)?.points ?? Math.max(c.need, 1);
  const count = c.kind === "points" ? `${c.balance} pts` : c.kind === "stamps" ? `${Math.min(c.balance, c.need)}/${c.need}` : "";
  const perRow = Math.min(c.need, 10);

  return (
    <div
      className={`group/card relative flex aspect-[1.75] w-full flex-col gap-3 overflow-hidden rounded-2xl px-5 py-[18px] text-left shadow-[inset_0_0_0_1px_rgba(255,255,255,0.35),0_0_0_0.5px_rgba(0,0,0,0.12),0_1px_2px_rgba(0,0,0,0.10),0_12px_36px_rgba(0,0,0,0.20)] ${className}`}
      style={{ background: c.color, color: ink }}
    >
      {/* studio light: highlight top left, shade bottom right */}
      <span aria-hidden className="pointer-events-none absolute inset-0 bg-[linear-gradient(135deg,rgba(255,255,255,0.22)_0%,rgba(255,255,255,0)_45%,rgba(0,0,0,0.12)_100%)]" />
      {/* metallic shine: a band of light sweeps across on hover. only on the big open card */}
      {shine && (
<span
        aria-hidden
        className="pointer-events-none absolute -inset-[40%] -translate-x-[60%] bg-[linear-gradient(115deg,transparent_40%,rgba(255,255,255,0.28)_50%,transparent_60%)] transition-transform duration-[900ms] ease-[cubic-bezier(.2,.7,.2,1)] group-hover/card:translate-x-[60%] motion-reduce:hidden"
      />
      )}
      <div className="relative flex items-center justify-between gap-3">
        <b className="truncate text-[19px] font-bold tracking-tight">{c.name}</b>
        <span className="shrink-0 text-[15px] tabular-nums">{count}</span>
      </div>
      <span
        className="relative -mt-2 self-start rounded-full px-2 py-0.5 text-[10px] font-bold"
        style={{ background: ink === "#FFFFFF" ? "rgba(255,255,255,.2)" : "rgba(31,36,51,.1)" }}
      >
        {SOURCE_LABEL[c.source]}
      </span>

      <div className="relative">
        {c.kind === "points" ? (
          <div className="relative mx-2 h-4">
            <span className="absolute inset-x-0 top-1 h-2 rounded-full" style={{ background: faint }} />
            <span className="absolute left-0 top-1 h-2 rounded-full" style={{ width: `${Math.min(100, (c.balance / top) * 100)}%`, background: ink }} />
            {c.levels.map((l) => (
              <span
                key={l.points}
                title={`${l.name} at ${l.points}`}
                className="absolute top-0 size-4 -translate-x-1/2 rounded-full border-2"
                style={{ left: `${(l.points / top) * 100}%`, borderColor: ink, background: c.balance >= l.points ? ink : c.color }}
              />
            ))}
          </div>
        ) : c.kind === "stamps" ? (
          <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${perRow}, minmax(0, 18px))` }}>
            {Array.from({ length: c.need }, (_, i) => (
              <span key={i} className="aspect-square rounded-full" style={{ background: i < c.balance ? ink : faint }} />
            ))}
          </div>
        ) : (
          <p className="font-mono text-[15px] tracking-[0.2em] opacity-90">•••• {c.code?.replace(/\D/g, "").slice(-4) || c.code?.slice(-4)}</p>
        )}
      </div>

      <p className={`relative mt-auto text-[13px] opacity-85 ${isReady(c) ? "font-semibold" : ""}`}>
        {isReady(c) ? "🎉 " : ""}
        {footer(c)}
      </p>
    </div>
  );
}
