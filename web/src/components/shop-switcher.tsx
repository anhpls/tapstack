"use client";

import { useTransition } from "react";
import { ChevronsUpDown } from "lucide-react";
import { switchShop } from "@/app/business/actions";
import type { StaffShop } from "@/lib/auth";

export function ShopSwitcher({ shops, currentId }: { shops: StaffShop[]; currentId: string }) {
  const [pending, startTransition] = useTransition();
  const current = shops.find((s) => s.id === currentId) ?? shops[0];
  const many = shops.length > 1;

  return (
    <div className={`relative flex items-center justify-between gap-2.5 rounded-2xl border border-line bg-white px-3.5 py-3 ${many ? "hover:border-muted focus-within:border-ink" : ""} ${pending ? "opacity-60" : ""}`}>
      <div className="min-w-0">
        <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Shop</p>
        <p className="truncate text-[15px] font-bold">{current?.name}</p>
      </div>
      {many && (
        <>
          <ChevronsUpDown className="h-4 w-4 shrink-0 text-muted" />
          {/* invisible native select on top: looks custom, works like a real dropdown */}
          <select
            aria-label="Switch shop"
            value={currentId}
            disabled={pending}
            onChange={(e) => startTransition(() => switchShop(e.target.value))}
            className="absolute inset-0 cursor-pointer opacity-0"
          >
            {shops.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </>
      )}
    </div>
  );
}
