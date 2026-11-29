"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Upload, Check } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { PosterArt, type PosterInfo } from "@/components/posters/poster-art";
import { CTAS, FONTS, QR_FRAMES, QR_SIZES, QR_SPOTS, SCHEMES, SIZES, STYLES, SWATCHES, palette, sizeOf, type PosterDesign } from "@/lib/posters/poster";
import { previewUpload, savePoster } from "@/app/business/settings/poster/actions";

const MAX_MB = 20;

export function PosterStudio({
  shopId,
  initial,
  info: baseInfo,
  presets,
  canEdit,
}: {
  shopId: string;
  initial: PosterDesign;
  info: PosterInfo;
  presets: string[];
  canEdit: boolean;
}) {
  const router = useRouter();
  const [d, setD] = useState<PosterDesign>(initial);
  const [saved, setSaved] = useState<PosterDesign>(initial);
  const [uploadUrl, setUploadUrl] = useState(baseInfo.uploadUrl);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [pending, start] = useTransition();
  const set = (p: Partial<PosterDesign>) => setD((x) => ({ ...x, ...p }));

  const dirty = JSON.stringify(d) !== JSON.stringify(saved);
  const info: PosterInfo = { ...baseInfo, headline: d.headline?.trim() || presets[0], cta: d.cta?.trim() || "Scan to join", uploadUrl };
  const size = sizeOf(d);
  // the preview box takes whatever height is left on screen, and the art scales to fit it
  const box = useRef<HTMLDivElement>(null);
  const boxSize = useSize(box);
  const zoom = Math.min(1, (boxSize.w - 40) / size.baseW, (boxSize.h - 40) / size.baseH);
  const style = STYLES.find((s) => s.key === d.style)!;

  const save = (then?: () => void) =>
    start(async () => {
      const err = await savePoster(d);
      setError(err);
      if (!err) {
        setSaved(d);
        then?.();
      }
    });

  async function upload(file: File) {
    setError(null);
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) return setError("Use a PNG, JPG or WebP file. Export your PDF as a PNG first.");
    if (file.size > MAX_MB * 1024 * 1024) return setError(`That file is over ${MAX_MB} MB.`);
    setUploading(true);
    const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
    const path = `${shopId}/poster-${Date.now()}.${ext}`;
    const { error: upErr } = await createClient().storage.from("posters").upload(path, file, { contentType: file.type });
    if (upErr) {
      setUploading(false);
      return setError(upErr.message);
    }
    setUploadUrl(await previewUpload(path));
    set({ upload_path: path });
    setUploading(false);
  }

  const pill = (on: boolean) => `rounded-full border-[1.5px] px-3 py-2 text-xs font-bold ${on ? "border-ink bg-paper" : "border-line bg-white hover:border-ink"}`;
  const tile = (on: boolean) => `rounded-[10px] border-[1.5px] text-xs font-bold ${on ? "border-ink bg-paper" : "border-line bg-white hover:border-ink"}`;
  const input = "w-full rounded-[10px] border border-line px-3 py-2.5 text-sm outline-none focus:border-ink";
  const label = "text-[13px] font-bold";

  return (
    // on desktop the studio is exactly one screen tall: header, styles and preview stay put,
    // only the options panel scrolls. main has 28px top + 40px bottom padding
    <div className="flex flex-col gap-4 lg:h-[calc(100vh-68px)]">
      <header className="flex shrink-0 flex-wrap items-end justify-between gap-3">
        <div>
          <Link href="/business/settings?section=kit" className="text-[13px] font-semibold text-muted hover:text-ink">← Counter kit</Link>
          <h1 className="mt-1 text-2xl font-bold tracking-tight">Poster studio</h1>
        </div>
        <div className="flex items-center gap-2">
          {error && <span className="max-w-xs text-xs font-semibold text-rose-ink">{error}</span>}
          {!dirty && !pending && <span className="flex items-center gap-1 text-xs font-semibold text-sage-ink"><Check className="size-3.5" /> Saved</span>}
          {canEdit && (
            <button disabled={!dirty || pending} onClick={() => save()} className="h-10 rounded-full border border-[#D5D9D2] bg-white px-4 text-[13px] font-bold disabled:opacity-40">
              {pending ? "Saving…" : "Save"}
            </button>
          )}
          <button
            disabled={pending}
            onClick={() => (dirty && canEdit ? save(() => router.push("/print/poster")) : router.push("/print/poster"))}
            className="h-10 rounded-full bg-ink px-4 text-[13px] font-bold text-white disabled:opacity-50"
          >
            {dirty && canEdit ? "Save and print" : "Print"}
          </button>
        </div>
      </header>

      {/* every style, drawn for real with your words */}
      <section aria-label="Pick a style" className="flex shrink-0 flex-col gap-2">
        <span className="text-xs font-bold uppercase tracking-[0.8px] text-muted">Pick a style</span>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:mx-auto lg:w-full lg:max-w-[1100px] lg:grid-cols-9">
          {STYLES.map((s) => (
            <button
              key={s.key}
              type="button"
              disabled={!canEdit}
              onClick={() => set({ style: s.key })}
              className={`flex flex-col gap-2 rounded-[14px] border-2 bg-white p-2 text-left transition hover:-translate-y-0.5 ${d.style === s.key ? "border-ink" : "border-line hover:border-ink"}`}
            >
              <span className="relative aspect-[0.773] overflow-hidden rounded-lg bg-paper">
                <span className="pointer-events-none absolute left-0 top-0" style={{ zoom: 0.25 }}>
                  <PosterArt design={{ ...d, style: s.key, size: "letter" }} info={info} />
                </span>
              </span>
              <span className="flex flex-col">
                <span className="text-xs font-bold">{s.name}</span>
                <span className="text-[10px] text-muted">{s.sub}</span>
              </span>
            </button>
          ))}
        </div>
      </section>

      <div className="flex flex-wrap gap-6 lg:min-h-0 lg:flex-1 lg:flex-nowrap">
        <section aria-label="Preview" className="flex w-full flex-col gap-2 lg:h-full lg:w-[460px] lg:shrink-0">
          <span className="text-xs font-bold uppercase tracking-[0.8px] text-muted">Preview · {size.label}</span>
          <div ref={box} className="flex h-[560px] w-full items-center justify-center overflow-hidden rounded-[14px] bg-[#ECEAE3] lg:h-auto lg:min-h-0 lg:flex-1">
            <div style={{ zoom }} className="shadow-[0_18px_40px_rgba(30,43,42,.18)]">
              <PosterArt design={d} info={info} />
            </div>
          </div>
          <span className="text-[11px] text-muted">The QR is real. Scan it to try joining.</span>
        </section>

        <section aria-label="Customize" className="flex min-w-[320px] flex-1 flex-col gap-[18px] rounded-[18px] border border-line bg-white px-6 py-5 lg:h-full lg:overflow-y-auto">
          <div>
            <p className="text-[17px] font-bold">{style.name}</p>
            <p className="text-[13px] text-muted">{style.why}</p>
          </div>
          <fieldset disabled={!canEdit} className="contents">
            <div className="flex flex-col gap-2">
              <span className={label}>Size</span>
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                {SIZES.map((z) => (
                  <button key={z.key} type="button" onClick={() => set({ size: z.key })} className={`${tile(d.size === z.key)} flex flex-col items-start px-2.5 py-2 text-left`}>
                    <span className="text-xs font-bold">{z.name}</span>
                    <span className="text-[10px] font-normal text-muted">{z.sub}</span>
                  </button>
                ))}
              </div>
              {d.size === "custom" && (
                <div className="flex items-end gap-2">
                  {(["width_in", "height_in"] as const).map((k) => (
                    <label key={k} className="flex flex-col gap-1 text-[11px] text-muted">
                      {k === "width_in" ? "Width (in)" : "Height (in)"}
                      <input type="number" min={3} max={48} step={0.5} value={d[k] ?? (k === "width_in" ? 12 : 18)} onChange={(e) => set({ [k]: Number(e.target.value) })} className={`${input} w-24`} />
                    </label>
                  ))}
                  <span className="pb-3 text-[11px] text-muted">3 to 48 inches. Layouts reflow to fit.</span>
                </div>
              )}
            </div>

            {d.style !== "own" ? (
              <>
                <div className="flex flex-col gap-2">
                  <span className={label}>Headline</span>
                  <div className="flex flex-wrap gap-1.5">
                    {presets.map((h, i) => (
                      <button key={h} type="button" onClick={() => set({ headline: i === 0 ? null : h })} className={pill((d.headline ?? presets[0]) === h)}>{h}</button>
                    ))}
                  </div>
                  <input value={d.headline && !presets.includes(d.headline) ? d.headline : ""} onChange={(e) => set({ headline: e.target.value || null })} maxLength={60} placeholder="Or write your own headline" className={input} />
                  <span className="text-[11px] text-muted">The first two come from your reward settings, so they stay true if you change the reward.</span>
                </div>
                <CtaPicker d={d} set={set} pill={pill} input={input} label={label} />
                <ColorPicker d={d} set={set} cardColor={baseInfo.cardColor} label={label} />
                <div className="flex flex-col gap-2">
                  <span className={label}>Headline type</span>
                  <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4 lg:grid-cols-7">
                    {FONTS.map((f) => (
                      <button key={f.key} type="button" onClick={() => set({ font: f.key })} className={`${tile(d.font === f.key)} flex h-12 flex-col items-center justify-center leading-none`}>
                        <span style={{ fontFamily: f.css, fontWeight: f.weight, fontSize: 17 * f.scale }}>Aa</span>
                        <span className="mt-1 text-[10px] font-semibold text-muted">{f.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </>
            ) : (
              <>
                <label className="flex cursor-pointer items-center gap-3.5 rounded-[14px] border-[1.5px] border-dashed border-[#C9D6CF] p-4 hover:border-ink">
                  <span className="flex size-11 items-center justify-center rounded-xl bg-paper"><Upload className="size-5" /></span>
                  <span className="flex flex-1 flex-col">
                    <span className="text-sm font-bold">{d.upload_path ? "Replace your poster" : "Upload your poster"}</span>
                    <span className="text-xs text-muted">PNG, JPG or WebP, up to {MAX_MB} MB. Pick the size above that your file was made for.</span>
                  </span>
                  <span className="rounded-full bg-ink px-4 py-2 text-[13px] font-bold text-white">{uploading ? "Uploading…" : "Choose file"}</span>
                  <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
                </label>
                <div className="flex flex-col gap-2">
                  <span className={label}>Where the QR goes</span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {QR_SPOTS.map((s, i) => (
                      <button key={s} type="button" onClick={() => set({ qr_spot: i })} className={`${tile(d.qr_spot === i)} h-9`}>{s}</button>
                    ))}
                  </div>
                  <span className="text-[11px] text-muted">It always sits inside a safe margin so printers don’t trim it.</span>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="flex flex-col gap-2">
                    <span className={label}>QR size</span>
                    {QR_SIZES.map((s, i) => (
                      <button key={s.name} type="button" onClick={() => set({ qr_size: i })} className={`${tile(d.qr_size === i)} h-9`}>{s.name} · {s.inches} in</button>
                    ))}
                  </div>
                  <div className="flex flex-col gap-2">
                    <span className={label}>QR frame</span>
                    {QR_FRAMES.map((s, i) => (
                      <button key={s} type="button" onClick={() => set({ qr_frame: i })} className={`${tile(d.qr_frame === i)} h-9`}>{s}</button>
                    ))}
                  </div>
                </div>
                {d.qr_frame === 0 && <CtaPicker d={d} set={set} pill={pill} input={input} label={label} title="Label under the QR" />}
                <p className="rounded-xl bg-sage-soft px-3.5 py-3 text-xs leading-relaxed text-sage-ink">
                  <b>Keep it scannable.</b> Phones read a QR from about 10× its width, so 2 in works from roughly 20 in away. With “No frame”, put it on a light, plain part of your design.
                </p>
              </>
            )}
          </fieldset>

          <div className="flex flex-col gap-2">
            <span className={label}>Also print</span>
            <div className="grid grid-cols-3 gap-2">
              {[
                { name: "Table tents", sub: "4 per page, own editor", href: "/business/settings/tents" },
                { name: "Counter card", sub: "5 × 7 in, this style", href: "/print/poster?size=counter" },
                { name: "Instagram story", sub: "1080 × 1920, this style", href: "/print/poster?size=story" },
              ].map((x) => (
                <Link key={x.name} href={x.href} className="flex flex-col rounded-xl bg-paper px-3 py-2.5 hover:bg-hover">
                  <span className="text-[13px] font-bold">{x.name}</span>
                  <span className="text-[11px] text-muted">{x.sub}</span>
                </Link>
              ))}
            </div>
            <span className="text-[11px] text-muted">These use your saved design. Save first if you changed something.</span>
          </div>
        </section>
      </div>
    </div>
  );
}

function CtaPicker({ d, set, pill, input, label, title = "Call to action" }: { d: PosterDesign; set: (p: Partial<PosterDesign>) => void; pill: (on: boolean) => string; input: string; label: string; title?: string }) {
  const current = d.cta ?? CTAS[0];
  return (
    <div className="flex flex-col gap-2">
      <span className={label}>{title}</span>
      <div className="flex flex-wrap gap-1.5">
        {CTAS.map((c, i) => (
          <button key={c} type="button" onClick={() => set({ cta: i === 0 ? null : c })} className={pill(current === c)}>{c}</button>
        ))}
      </div>
      <input value={d.cta && !CTAS.includes(d.cta) ? d.cta : ""} onChange={(e) => set({ cta: e.target.value || null })} maxLength={40} placeholder="Or write your own, like “Scan for a free cookie”" className={input} />
    </div>
  );
}

// any color: the card color, a spectrum, the native picker or a hex code.
// then a scheme turns that one color into background, text and accent
export function ColorPicker({ d, set, cardColor, label }: { d: PosterDesign; set: (p: Partial<PosterDesign>) => void; cardColor: string; label: string }) {
  const base = d.color ?? cardColor;
  const [hex, setHex] = useState(base);
  const pick = (c: string | null) => {
    set({ color: c });
    setHex(c ?? cardColor);
  };
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-2">
        <span className={label}>Color</span>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => pick(null)} className={`flex h-[30px] items-center gap-2 rounded-full border-2 py-0.5 pl-0.5 pr-3 text-xs font-bold ${d.color === null ? "border-ink" : "border-line hover:border-ink"}`}>
            <span className="size-[22px] rounded-full" style={{ background: cardColor }} />
            Card color
          </button>
          <label className="flex h-[30px] items-center gap-2 rounded-full border-2 border-line py-0.5 pl-0.5 pr-2 text-xs font-bold hover:border-ink">
            <input type="color" value={base} onChange={(e) => pick(e.target.value.toUpperCase())} className="size-[22px] rounded-full" aria-label="Any color" />
            Any color
          </label>
          <input
            value={hex}
            onChange={(e) => {
              const v = e.target.value.trim();
              setHex(v);
              if (/^#?[0-9A-Fa-f]{6}$/.test(v)) set({ color: `#${v.replace("#", "").toUpperCase()}` });
            }}
            maxLength={7}
            aria-label="Hex code"
            className="h-[30px] w-24 rounded-full border border-line px-3 font-mono text-xs outline-none focus:border-ink"
          />
        </div>
        <div className="grid grid-cols-[repeat(13,minmax(0,1fr))] gap-1">
          {SWATCHES.map((c) => (
            <button
              key={c}
              type="button"
              aria-label={c}
              onClick={() => pick(c)}
              className={`aspect-square rounded-md border-2 transition hover:scale-110 ${d.color === c ? "border-ink" : "border-black/5"}`}
              style={{ background: c }}
            />
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <span className={label}>Color scheme</span>
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
          {SCHEMES.map((sc) => {
            const p = palette(base, sc.key);
            const on = d.scheme === sc.key;
            return (
              <button key={sc.key} type="button" onClick={() => set({ scheme: sc.key })} className={`flex items-center gap-2.5 rounded-xl border-[1.5px] p-2 text-left ${on ? "border-ink bg-paper" : "border-line bg-white hover:border-ink"}`}>
                {/* a tiny poster: background, headline in the text color, accent block */}
                <span className="relative flex h-10 w-8 shrink-0 flex-col justify-between overflow-hidden rounded-[5px] p-1 shadow-sm" style={{ background: p.bg }}>
                  <span className="h-1 w-5 rounded-full" style={{ background: p.ink }} />
                  <span className="h-1 w-3.5 rounded-full" style={{ background: p.ink }} />
                  <span className="h-3 w-full rounded-sm" style={{ background: p.accent }} />
                </span>
                <span className="flex min-w-0 flex-col">
                  <span className="text-xs font-bold">{sc.name}</span>
                  <span className="truncate text-[10px] text-muted">{sc.sub}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// live width and height of an element, for fitting the preview
function useSize(ref: React.RefObject<HTMLDivElement | null>) {
  const [size, setSize] = useState({ w: 480, h: 620 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return size;
}
