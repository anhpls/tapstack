import Link from "next/link";
import { Moon, TrendingUp, TrendingDown, Users, Tag, Check, PenLine } from "lucide-react";
import type { Run } from "@/lib/data/night-shift";

const ICONS: Record<string, { icon: typeof Moon; bg: string; fg: string }> = {
  day: { icon: TrendingUp, bg: "#2A3633", fg: "#E9C9B4" },
  win: { icon: Check, bg: "#24402F", fg: "#8DD6A8" },
  miss: { icon: TrendingDown, bg: "#3A2A26", fg: "#F2B8A6" },
  people: { icon: Users, bg: "#2A3633", fg: "#E9C9B4" },
  did: { icon: Tag, bg: "#24402F", fg: "#8DD6A8" },
  draft: { icon: PenLine, bg: "#3A2A26", fg: "#F2B8A6" },
};

// the morning summary. dark like the night it was written in
export function ShiftNotes({ run, mode, enabled, tz, link = true }: { run: Run; mode: string; enabled: boolean; tz: string; link?: boolean }) {
  const when = new Date(run.ran_at);
  const day = when.toLocaleDateString("en-US", { weekday: "long", timeZone: tz });
  const at = when.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: tz });
  const tag = !enabled ? ["OFF", "#2A3633", "#9FB0AA"] : mode === "auto" ? ["ON SHIFT", "#24402F", "#8DD6A8"] : ["SUGGESTING", "#3A3226", "#E9C9B4"];
  const st = run.stats ?? {};
  return (
    <section aria-label="Shift notes" className="relative flex flex-col gap-4 overflow-hidden rounded-[22px] bg-[#141A19] px-6 py-5 text-[#F1ECE2]">
      <div className="flex items-center gap-3">
        <span className="flex size-10 items-center justify-center rounded-xl bg-[#232C2A]"><Moon className="size-5 text-[#E9C9B4]" /></span>
        <span className="flex flex-1 flex-col">
          <span className="text-base font-extrabold">Shift notes · {day}</span>
          <span className="text-xs text-[#9FB0AA]">Night Shift worked at {at}</span>
        </span>
        <span className="rounded-full px-2.5 py-1 text-[11px] font-extrabold" style={{ background: tag[1], color: tag[2] }}>{tag[0]}</span>
      </div>
      <div className="flex flex-col gap-2.5">
        {run.notes.map((n, i) => {
          const look = ICONS[n.kind] ?? ICONS.day;
          const Icon = look.icon;
          return (
            <div key={i} className="flex items-start gap-3">
              <span className="flex size-[26px] shrink-0 items-center justify-center rounded-lg" style={{ background: look.bg, color: look.fg }}><Icon className="size-3.5" strokeWidth={2.4} /></span>
              <p className="flex-1 text-sm leading-relaxed"><b>{n.title}</b> <span className="text-[#B7C3BE]">{n.body}</span></p>
            </div>
          );
        })}
      </div>
      <div className="grid gap-2.5 sm:grid-cols-3">
        <Kpi v={`+${st.extra30 ?? 0}`} l="extra visits from Night Shift, last 30 days" c="#8DD6A8" />
        <Kpi v={`≈ $${st.value30 ?? 0}`} l={`what those visits spent (at $${(st.bill ?? 0).toFixed(2)} a visit)`} />
        <Kpi v={`$${Math.round(st.spent30 ?? 0)}`} l="what it cost you" />
      </div>
      {link && <Link href="/business/night-shift" className="text-[13px] font-bold text-[#E9C9B4] hover:text-white">Night Shift settings and history →</Link>}
    </section>
  );
}

function Kpi({ v, l, c = "#F1ECE2" }: { v: string; l: string; c?: string }) {
  return (
    <span className="flex flex-col gap-0.5 rounded-[14px] bg-[#1E2624] px-3.5 py-3">
      <span className="text-[22px] font-black tracking-tight" style={{ color: c }}>{v}</span>
      <span className="text-[11px] text-[#9FB0AA]">{l}</span>
    </span>
  );
}
