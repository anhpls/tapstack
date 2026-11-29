"use client";

import { useEffect, useState } from "react";
import { Pause, Play } from "lucide-react";
import type { DayEvent } from "@/lib/analytics";
import { SHOP_TZ } from "@/lib/tz";

const START = 6; // replay runs 6 am to 10 pm
const END = 22;

// hour of day (decimal) in the shop's timezone
const localHour = (iso: string) => {
  const [h, m] = new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: SHOP_TZ }).split(":").map(Number);
  return h + m / 60;
};

const color: Record<string, string> = { stamp: "bg-blue", reward: "bg-coral", join: "bg-sage-ink" };

// watch a day happen: drag the slider or press play
export function DayReplay({ events, label }: { events: DayEvent[]; label: string }) {
  const [t, setT] = useState(START + 6);
  const [playing, setPlaying] = useState(false);

  // while playing, move the clock forward (setstate in a timer callback is fine)
  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => {
      setT((x) => {
        if (x >= END) {
          setPlaying(false);
          return END;
        }
        return x + 0.06;
      });
    }, 50);
    return () => clearInterval(id);
  }, [playing]);

  // spread dots up and down so they don't stack, same spot every render
  const dots = events.map((e, i) => ({ ...e, h: localHour(e.at), y: 14 + ((i * 37) % 62) }));
  const seen = dots.filter((d) => d.h <= t && d.kind === "stamp").length;
  const hh = Math.floor(t);
  const mm = Math.floor((t - hh) * 60);
  const clock = `${hh % 12 || 12}:${String(mm).padStart(2, "0")} ${hh < 12 ? "AM" : "PM"}`;
  const pos = (h: number) => `${((h - START) / (END - START)) * 100}%`;

  return (
    <section aria-label="Replay a day" className="flex flex-col gap-4 rounded-[18px] border border-line bg-white px-6 py-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[13px] font-bold uppercase tracking-wider text-muted">Replay</p>
          <h2 className="mt-1 text-xl font-bold tracking-tight">{label}, minute by minute</h2>
        </div>
        <span className="font-mono text-[15px] font-semibold tabular-nums">{clock} · {seen} visits</span>
      </div>

      {events.length === 0 ? (
        <p className="rounded-xl bg-paper py-8 text-center text-sm text-muted">Nothing happened at the counter that day.</p>
      ) : (
        <div className="relative h-24 overflow-hidden rounded-xl bg-paper">
          {dots.map((d, i) => (
            <span
              key={i}
              title={`${new Date(d.at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: SHOP_TZ })} · ${d.kind}`}
              className={`absolute rounded-full transition-opacity duration-300 ${color[d.kind] ?? "bg-blue"} ${d.kind === "stamp" ? "h-[9px] w-[9px]" : "h-3 w-3"}`}
              style={{ left: pos(d.h), top: d.y, opacity: d.h <= t ? 1 : 0.12 }}
            />
          ))}
          <span className="absolute inset-y-0 w-0.5 bg-ink" style={{ left: pos(t) }} />
        </div>
      )}

      <div className="flex items-center gap-3.5">
        <button
          onClick={() => {
            if (!playing && t >= END - 0.1) setT(START);
            setPlaying(!playing);
          }}
          aria-label={playing ? "Pause replay" : "Play replay"}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-ink text-white hover:bg-[#46574F]"
        >
          {playing ? <Pause className="h-[18px] w-[18px]" fill="currentColor" /> : <Play className="h-[18px] w-[18px]" fill="currentColor" />}
        </button>
        <label className="flex flex-1">
          <span className="sr-only">Time of day</span>
          <input
            type="range"
            min={START}
            max={END}
            step={0.05}
            value={t}
            onChange={(e) => {
              setPlaying(false);
              setT(Number(e.target.value));
            }}
            className="w-full accent-ink"
          />
        </label>
        <span className="hidden gap-3.5 whitespace-nowrap text-xs text-ink-soft sm:flex">
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-blue" />Stamp</span>
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-coral" />Reward</span>
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-sage-ink" />New member</span>
        </span>
      </div>
    </section>
  );
}
