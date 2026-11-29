"use client";

export function PrintButton({ label = "Print poster" }: { label?: string }) {
  return (
    <button onClick={() => window.print()} className="rounded-full bg-ink px-5 py-2.5 text-sm font-bold text-white print:hidden">
      {label}
    </button>
  );
}
