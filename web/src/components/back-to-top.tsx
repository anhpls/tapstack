"use client";

import { useSyncExternalStore } from "react";
import { ArrowUp } from "lucide-react";

// true as soon as you've scrolled at all (even the short jump to the first section)
function subscribe(onChange: () => void) {
  window.addEventListener("scroll", onChange, { passive: true });
  return () => window.removeEventListener("scroll", onChange);
}
const scrolledDown = () => window.scrollY > 40;
const notOnServer = () => false;

// labeled pill that floats in the corner and glides back to the top
export function BackToTop() {
  const show = useSyncExternalStore(subscribe, scrolledDown, notOnServer);

  return (
    <button
      onClick={() => window.scrollTo({ top: 0 })} // smooth comes from the css scroll-behavior
      tabIndex={show ? 0 : -1}
      className={`fixed bottom-6 right-6 z-20 flex h-11 items-center gap-2 rounded-full bg-ink pl-4 pr-5 text-sm font-bold text-white shadow-[0_8px_24px_rgba(30,43,42,0.18)] transition-all duration-300 hover:bg-[#46574F] ${
        show ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-3 opacity-0"
      }`}
    >
      <ArrowUp className="h-4 w-4" strokeWidth={2.5} />
      Back to top
    </button>
  );
}
