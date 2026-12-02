"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { addProgramCard, type ProgramInput } from "@/app/wallet-actions";

const COLORS = ["#1E3932", "#2F4A7A", "#5B7DB1", "#4E7A62", "#C96F4A", "#B9667A", "#8A6A9E", "#E7DCC8", "#E9D5B5", "#1D1D1F"];
const FORMATS: { k: ProgramInput["format"]; l: string }[] = [
  { k: "barcode", l: "Barcode" },
  { k: "number", l: "Member number" },
  { k: "phone", l: "Phone number" },
];

// add another brand's card: name, the number their cashier needs, a color
export function AddProgramSheet({
  open,
  onClose,
  preset,
}: {
  open: boolean;
  onClose: () => void;
  preset?: { name: string; category: string; color: string };
}) {
  const router = useRouter();
  const [p, setP] = useState<ProgramInput>({ name: "", category: "cafe", code: "", format: "barcode", color: COLORS[0] });
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  // fill in the brand when opened from explore
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  const [seen, setSeen] = useState<string | null>(null);
  const key = open ? (preset?.name ?? "blank") : null;
  if (key !== seen) {
    setSeen(key);
    if (open) {
      setError(null);
      setP({ name: preset?.name ?? "", category: preset?.category ?? "cafe", code: "", format: "barcode", color: preset?.color ?? COLORS[0] });
    }
  }

  if (!open) return null;
  const save = () =>
    start(async () => {
      const err = await addProgramCard(p);
      if (err) return setError(err);
      onClose();
      router.push("/");
      router.refresh();
    });
  const field = "h-12 w-full rounded-[14px] border border-[#D2D2D7] px-4 text-[15px] outline-none focus:border-[#1D1D1F]";

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto px-4 pt-[10vh]">
      <button type="button" aria-label="Close" onClick={onClose} className="fixed inset-0 cursor-default bg-[#F5F0EC]/55 backdrop-blur-xl" />
      <div role="dialog" aria-modal="true" aria-labelledby="add-title" className="ld-pop relative flex w-full max-w-[440px] flex-col gap-3.5 rounded-[28px] bg-white px-8 pb-7 pt-9 shadow-[0_40px_100px_-20px_rgba(50,30,20,0.3),0_0_0_1px_rgba(0,0,0,0.04)]">
        <button type="button" aria-label="Close" onClick={onClose} className="absolute right-4 top-4 flex size-8 items-center justify-center rounded-full bg-[#F5F5F7] text-[#6E6E73]">
          <X className="size-4" />
        </button>
        <h2 id="add-title" className="font-display text-[26px] font-extrabold tracking-tight">Add a member card</h2>
        <p className="-mt-1.5 text-sm leading-relaxed text-[#6E6E73]">
          For programs that live in another app. Tapstack keeps the number ready to show at their register. Your points stay in their app.
        </p>
        <label className="text-[13px] font-bold">
          Program
          <input className={`${field} mt-1 font-normal`} placeholder="CAVA Rewards" value={p.name} onChange={(e) => setP({ ...p, name: e.target.value })} />
        </label>
        <div className="flex gap-1.5">
          {FORMATS.map((f) => (
            <button key={f.k} type="button" onClick={() => setP({ ...p, format: f.k })} className={`h-9 flex-1 rounded-full border text-xs font-bold ${p.format === f.k ? "border-[#1D1D1F] bg-[#1D1D1F] text-white" : "border-[#E6E3DC]"}`}>
              {f.l}
            </button>
          ))}
        </div>
        <label className="text-[13px] font-bold">
          {p.format === "phone" ? "Phone number on the account" : "Number on your card or in their app"}
          <input
            className={`${field} mt-1 font-mono font-normal tracking-wider`}
            inputMode={p.format === "barcode" ? "text" : "numeric"}
            placeholder={p.format === "phone" ? "(555) 010-0182" : "6198 2210 4471 0093"}
            value={p.code}
            onChange={(e) => setP({ ...p, code: e.target.value })}
          />
        </label>
        <div className="flex gap-1.5">
          {[
            ["cafe", "Coffee"],
            ["boba", "Boba"],
            ["bakery", "Bakery"],
            ["restaurant", "Restaurant"],
          ].map(([k, l]) => (
            <button key={k} type="button" onClick={() => setP({ ...p, category: k })} className={`h-9 flex-1 rounded-full border text-xs font-bold ${p.category === k ? "border-[#1D1D1F] bg-[#1D1D1F] text-white" : "border-[#E6E3DC]"}`}>
              {l}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[13px] font-bold">Card color</span>
          {COLORS.map((c) => (
            <button key={c} type="button" aria-label={c} onClick={() => setP({ ...p, color: c })} className="size-6 rounded-full border-2 border-white" style={{ background: c, boxShadow: `0 0 0 ${p.color === c ? 2 : 1}px ${p.color === c ? "#1D1D1F" : "#E6E3DC"}` }} />
          ))}
        </div>
        {error && <p className="text-sm font-semibold text-[#9A4A38]">{error}</p>}
        <button type="button" disabled={pending} onClick={save} className="mt-1 h-[52px] rounded-full bg-[#1D1D1F] font-semibold text-white hover:bg-black disabled:opacity-60">
          {pending ? "Adding…" : "Add to my stack"}
        </button>
      </div>
    </div>
  );
}
