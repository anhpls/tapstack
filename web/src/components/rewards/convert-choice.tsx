"use client";

// shown when a shop switches between stamps and points: how should everyone's balance carry over
export function ConvertChoice({ value, onChange, example }: { value: "keep" | "reset"; onChange: (v: "keep" | "reset") => void; example: string }) {
  const opt = (k: "keep" | "reset", title: string, sub: string) => (
    <label className={`flex flex-1 cursor-pointer items-start gap-2.5 rounded-xl border-[1.5px] px-3.5 py-3 ${value === k ? "border-ink bg-paper" : "border-line bg-white hover:border-ink"}`}>
      <input type="radio" name="convert-choice" checked={value === k} onChange={() => onChange(k)} className="mt-0.5 accent-ink" />
      <span className="flex flex-col gap-0.5">
        <span className="text-[13px] font-bold">{title}</span>
        <span className="text-xs text-muted">{sub}</span>
      </span>
    </label>
  );
  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-[#E9C9A0] bg-sand-soft/50 px-4 py-3.5">
      <p className="text-[13px] font-bold text-sand-ink">You’re switching programs. What happens to everyone’s balance?</p>
      <div className="flex flex-wrap gap-2">
        {opt("keep", "Keep their progress", `Same share of the way to a reward. ${example}`)}
        {opt("reset", "Start everyone at 0", "A clean slate. Rewards they already used stay in their history.")}
      </div>
    </div>
  );
}
