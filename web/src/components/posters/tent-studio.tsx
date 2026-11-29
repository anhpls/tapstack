"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { CTAS, DEFAULT_DESIGN, FONTS, type PosterDesign } from "@/lib/posters/poster";
import { tentHalf, type Program, type TentDesign } from "@/lib/posters/tent";
import { TentHalf, RewardHalf } from "@/components/posters/tent-art";
import { ColorPicker } from "@/components/posters/poster-studio";
import type { PosterInfo } from "@/components/posters/poster-art";
import { saveTent } from "@/app/business/settings/tents/actions";

// the table tents' own editor. anything left alone follows the poster studio
export function TentStudio({
  poster,
  initial,
  info,
  program,
  presets,
  backPresets,
  canEdit,
}: {
  poster: PosterDesign;
  initial: TentDesign;
  info: PosterInfo;
  program: Program;
  presets: string[]; // headline ideas, same as the poster's
  backPresets: string[];
  canEdit: boolean;
}) {
  const router = useRouter();
  const [t, setT] = useState<TentDesign>(initial);
  const [saved, setSaved] = useState(JSON.stringify(initial));
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const set = (p: Partial<TentDesign>) => setT((x) => ({ ...x, ...p }));
  const dirty = JSON.stringify(t) !== saved;
  const half = tentHalf(poster, t, info, program);

  const save = (then?: () => void) =>
    start(async () => {
      const err = await saveTent(t);
      setError(err);
      if (!err) {
        setSaved(JSON.stringify(t));
        then?.();
      }
    });

  const pill = (on: boolean) => `rounded-full border-[1.5px] px-3 py-2 text-xs font-bold ${on ? "border-ink bg-paper" : "border-line bg-white hover:border-ink"}`;
  const tile = (on: boolean) => `rounded-[10px] border-[1.5px] text-xs font-bold ${on ? "border-ink bg-paper" : "border-line bg-white hover:border-ink"}`;
  const input = "w-full rounded-[10px] border border-line px-3 py-2.5 text-sm outline-none focus:border-ink";
  const label = "text-[13px] font-bold";
  // the color picker speaks poster designs, so hand it one made of the tent's own color
  const colorDesign: PosterDesign = { ...DEFAULT_DESIGN, color: t.tent_color ?? poster.color, scheme: t.tent_scheme ?? poster.scheme };

  return (
    <div className="flex flex-col gap-4 lg:h-[calc(100vh-68px)]">
      <header className="flex shrink-0 flex-wrap items-end justify-between gap-3">
        <div>
          <Link href="/business/settings?section=kit" className="text-[13px] font-semibold text-muted hover:text-ink">← Counter kit</Link>
          <h1 className="mt-1 text-2xl font-bold tracking-tight">Table tents</h1>
        </div>
        <div className="flex items-center gap-2">
          {error && <span className="max-w-xs text-xs font-semibold text-rose-ink">{error}</span>}
          {!dirty && !pending && <span className="flex items-center gap-1 text-xs font-semibold text-sage-ink"><Check className="size-3.5" /> Saved</span>}
          {canEdit && (
            <button disabled={!dirty || pending} onClick={() => save()} className="h-10 rounded-full border border-[#D5D9D2] bg-white px-4 text-[13px] font-bold disabled:opacity-40">
              {pending ? "Saving…" : "Save"}
            </button>
          )}
          <button onClick={() => (dirty && canEdit ? save(() => router.push("/print/tents")) : router.push("/print/tents"))} className="h-10 rounded-full bg-ink px-4 text-[13px] font-bold text-white">
            {dirty && canEdit ? "Save and print" : "Print"}
          </button>
        </div>
      </header>

      <div className="flex flex-wrap gap-6 lg:min-h-0 lg:flex-1 lg:flex-nowrap">
        {/* one tent, both sides, at real proportions (4.25 x 2.75 in each) */}
        <section aria-label="Preview" className="flex w-full flex-col gap-3 lg:w-[460px] lg:shrink-0">
          <span className="text-xs font-bold uppercase tracking-[0.8px] text-muted">Front · faces the customer</span>
          <div className="aspect-[4.25/2.75] w-full overflow-hidden rounded-xl bg-white shadow-[0_10px_24px_rgba(30,43,42,.12)]">
            <div className="h-[2.75in] w-[4.25in] origin-top-left" style={{ zoom: "var(--z)" } as React.CSSProperties} ref={(el) => { if (el?.parentElement) el.style.setProperty("--z", String(el.parentElement.clientWidth / 408)); }}>
              <TentHalf {...half} />
            </div>
          </div>
          <span className="text-xs font-bold uppercase tracking-[0.8px] text-muted">Back · the other side of the table</span>
          <div className="aspect-[4.25/2.75] w-full overflow-hidden rounded-xl bg-white shadow-[0_10px_24px_rgba(30,43,42,.12)]">
            <div className="h-[2.75in] w-[4.25in] origin-top-left" style={{ zoom: "var(--z)" } as React.CSSProperties} ref={(el) => { if (el?.parentElement) el.style.setProperty("--z", String(el.parentElement.clientWidth / 408)); }}>
              <RewardHalf {...half} />
            </div>
          </div>
          <span className="text-[11px] text-muted">4 tents print on one letter page. The QR is real.</span>
        </section>

        <section aria-label="Customize" className="flex min-w-[320px] flex-1 flex-col gap-[18px] rounded-[18px] border border-line bg-white px-6 py-5 lg:h-full lg:overflow-y-auto">
          <p className="rounded-xl bg-paper px-3.5 py-2.5 text-xs text-ink-soft">Anything you leave alone follows your <Link href="/business/settings/poster" className="font-bold underline">poster</Link>, so the two match.</p>
          <fieldset disabled={!canEdit} className="contents">
            <TextPick title="Front headline" value={t.tent_headline} fallback={info.headline} presets={presets} max={60} onChange={(v) => set({ tent_headline: v })} pill={pill} input={input} label={label} />
            <TextPick title="Front call to action" value={t.tent_cta} fallback={info.cta} presets={CTAS} max={40} onChange={(v) => set({ tent_cta: v })} pill={pill} input={input} label={label} />
            <TextPick title="Back line" value={t.tent_back} fallback={backPresets[0]} presets={backPresets} max={60} onChange={(v) => set({ tent_back: v })} pill={pill} input={input} label={label} />

            <label className="flex items-center gap-3 rounded-[14px] border border-line p-3.5">
              <input type="checkbox" checked={t.tent_steps} onChange={(e) => set({ tent_steps: e.target.checked })} className="size-4 accent-ink" />
              <span className="flex flex-col">
                <span className="text-[13px] font-bold">Show the 3 steps on the back</span>
                <span className="text-xs text-muted">Scan the code · {program.points ? "earn points" : "get a stamp each visit"} · enjoy the reward</span>
              </span>
            </label>

            <div className="flex flex-col gap-2">
              <ColorPicker d={colorDesign} set={(p) => set({ ...(p.color !== undefined ? { tent_color: p.color } : {}), ...(p.scheme ? { tent_scheme: p.scheme } : {}) })} cardColor={info.cardColor} label={label} />
              {(t.tent_color || t.tent_scheme) && (
                <button type="button" onClick={() => set({ tent_color: null, tent_scheme: null })} className="w-fit text-xs font-bold text-muted hover:text-ink">Use the poster’s colors</button>
              )}
            </div>

            <div className="flex flex-col gap-2">
              <span className={label}>Headline type</span>
              <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4 lg:grid-cols-7">
                {FONTS.map((f) => (
                  <button key={f.key} type="button" onClick={() => set({ tent_font: f.key })} className={`${tile((t.tent_font ?? poster.font) === f.key)} flex h-12 flex-col items-center justify-center leading-none`}>
                    <span style={{ fontFamily: f.css, fontWeight: f.weight, fontSize: 17 * f.scale }}>Aa</span>
                    <span className="mt-1 text-[10px] font-semibold text-muted">{f.name}</span>
                  </button>
                ))}
              </div>
              {t.tent_font && <button type="button" onClick={() => set({ tent_font: null })} className="w-fit text-xs font-bold text-muted hover:text-ink">Use the poster’s font</button>}
            </div>
          </fieldset>
        </section>
      </div>
    </div>
  );
}

// presets plus write your own. null = follow the poster
function TextPick({ title, value, fallback, presets, max, onChange, pill, input, label }: {
  title: string; value: string | null; fallback: string; presets: string[]; max: number;
  onChange: (v: string | null) => void; pill: (on: boolean) => string; input: string; label: string;
}) {
  const current = value ?? fallback;
  return (
    <div className="flex flex-col gap-2">
      <span className={label}>{title}</span>
      <div className="flex flex-wrap gap-1.5">
        {presets.map((p) => (
          <button key={p} type="button" onClick={() => onChange(p === fallback ? null : p)} className={pill(current === p)}>{p}</button>
        ))}
      </div>
      <input value={value && !presets.includes(value) ? value : ""} onChange={(e) => onChange(e.target.value || null)} maxLength={max} placeholder="Or write your own" className={input} />
    </div>
  );
}
