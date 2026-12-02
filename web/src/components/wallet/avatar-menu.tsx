"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Layers, Compass, Store, LogOut } from "lucide-react";
import { signOut } from "@/app/actions";

// the round letter in the top right opens your account menu
export function AvatarMenu({ initial, name, email, isStaff }: { initial: string; name: string | null; email: string; isStaff: boolean }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  // close on a click outside or esc
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const item = "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm text-[#1D1D1F] hover:bg-[#F5F3F0]";
  return (
    <div ref={box} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Account menu"
        onClick={() => setOpen((o) => !o)}
        className={`flex size-9 items-center justify-center rounded-full bg-[#F8CBB8] text-[13px] font-extrabold text-[#8A3B26] transition-shadow ${open ? "shadow-[0_0_0_3px_#fff,0_0_0_5px_#E07F50]" : "hover:shadow-[0_0_0_3px_#fff,0_0_0_5px_#F3D6C6]"}`}
      >
        {initial}
      </button>
      {open && (
        <div role="menu" className="ld-pop absolute right-0 top-12 z-50 w-64 rounded-2xl bg-white p-2 shadow-[0_24px_60px_-16px_rgba(50,30,20,0.3),0_0_0_1px_rgba(0,0,0,0.06)]">
          <div className="flex items-center gap-3 px-3 pb-3 pt-2">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#F8CBB8] text-sm font-extrabold text-[#8A3B26]">{initial}</span>
            <span className="min-w-0">
              <b className="block truncate text-sm">{name ?? (email ? "Your account" : "Demo guest")}</b>
              <span className="block truncate text-xs text-[#86868B]">{email || "Not signed up yet"}</span>
            </span>
          </div>
          <div className="my-1 h-px bg-[#F0EDE9]" />
          <Link role="menuitem" href="/" className={item} onClick={() => setOpen(false)}>
            <Layers className="size-4 text-[#86868B]" aria-hidden /> Your stack
          </Link>
          <Link role="menuitem" href="/explore" className={item} onClick={() => setOpen(false)}>
            <Compass className="size-4 text-[#86868B]" aria-hidden /> Explore
          </Link>
          {isStaff && (
            <Link role="menuitem" href="/business" className={item} onClick={() => setOpen(false)}>
              <Store className="size-4 text-[#86868B]" aria-hidden /> Switch to business
            </Link>
          )}
          <div className="my-1 h-px bg-[#F0EDE9]" />
          <form action={signOut}>
            <button role="menuitem" className={`${item} text-[#9A4A38]`}>
              <LogOut className="size-4" aria-hidden /> {email ? "Sign out" : "Leave demo"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
