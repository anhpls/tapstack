"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Moon, Zap, Printer } from "lucide-react";
import { AlphaBadge } from "@/components/layout/alpha-badge";
import { StackPlayground } from "@/components/landing/stack-playground";
import { SignInDialog } from "@/components/landing/sign-in-dialog";

// signed out visitors land here: the customer hub first, shops second, sign in on top
export default function LoginPage() {
  // useSearchParams needs a suspense boundary with cacheComponents on
  return (
    <Suspense fallback={null}>
      <Landing />
    </Suspense>
  );
}

function Landing() {
  const params = useSearchParams();
  // only follow our own paths, never another site
  const raw = params.get("next") ?? "";
  const next = raw.startsWith("/") && !raw.startsWith("//") ? raw : "/";
  // someone sent here from a protected page wants to sign in, so open it for them
  const [open, setOpen] = useState(!!raw || params.has("signin"));
  const close = useCallback(() => setOpen(false), []);

  // the shops band fades up the first time it scrolls into view
  const shopsRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = shopsRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        el.classList.add("shown");
        io.disconnect();
      },
      { threshold: 0.2 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <main className="min-h-screen bg-white text-[#1D1D1F]">
      <nav className="sticky top-0 z-40 border-b border-black/[0.06] bg-white/70 backdrop-blur-xl backdrop-saturate-150">
        <div className="mx-auto flex max-w-[1340px] items-center justify-between px-5 py-3.5 md:px-12">
          <div className="flex items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand/tapstack-wordmark.svg"
              alt="Tapstack"
              className="h-11"
            />
            <AlphaBadge />
          </div>
          <div className="flex items-center gap-4">
            <a
              href="#shops"
              className="hidden text-[13px] text-[#515154] hover:text-[#1D1D1F] sm:block"
            >
              For shops
            </a>
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="text-sm font-semibold text-[#B5543C] hover:underline"
            >
              Sign in
            </button>
            <a
              href="/demo"
              className="flex h-[34px] items-center rounded-full bg-[#1D1D1F] px-4 text-[13px] font-semibold text-white hover:bg-black"
            >
              Try the demo
            </a>
          </div>
        </div>
      </nav>

      <section className="flex flex-col items-center gap-5 px-6 pt-20 text-center md:pt-24">
        <span
          className="ld-in text-base font-semibold text-[#6E6E73]"
          style={{ animationDelay: "0.05s" }}
        >
          Tapstack <span className="text-[#D47058]">Alpha</span>
        </span>
        <h1 className="font-display text-[52px] font-extrabold leading-[0.96] tracking-[-0.04em] sm:text-[76px] lg:text-[96px]">
          <span
            className="ld-in inline-block"
            style={{ animationDelay: "0.2s" }}
          >
            Every reward you earn.
          </span>
          <br />
          <span
            style={{ animationDelay: "0.45s" }}
            className="ld-in inline-block bg-gradient-to-r from-[#F2A47C] via-[#E07F50] to-[#C9583F] bg-clip-text text-transparent"
          >
            One stack.
          </span>
        </h1>
        <p
          style={{ animationDelay: "0.7s" }}
          className="ld-in max-w-[660px] text-lg font-medium leading-relaxed text-[#6E6E73] md:text-[21px]"
        >
          Stamp cards, points and offers from every café, bakery, and restuarant
          you visit, all in one app. Even the paper ones in your wallet.
        </p>
      </section>

      <div className="ld-in" style={{ animationDelay: "1s" }}>
        <StackPlayground />
      </div>

      <section
        ref={shopsRef}
        id="shops"
        className="ld-reveal mx-4 mt-20 grid scroll-mt-24 items-center gap-10 rounded-[32px] bg-[#141A19] p-8 text-[#F1ECE2] md:mx-12 md:p-14 lg:grid-cols-[1.2fr_1fr]"
      >
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-[#E9C9B4]">
            For shops
          </p>
          <h2 className="mt-2 font-display text-4xl font-extrabold leading-[1.02] tracking-tight md:text-5xl">
            Your customers are
            <br />
            already stacking.
          </h2>
          <p className="mb-6 mt-3.5 max-w-[520px] text-[17px] leading-relaxed text-[#B7C3BE]">
            Join the stack and your card shows up next to every other place they
            love. No app to build, no hardware. Print a QR code and you’re open.
          </p>
          <div className="flex flex-wrap items-center gap-4">
            <a
              href="/demo"
              className="flex h-12 items-center rounded-full bg-[#F1ECE2] px-6 font-semibold text-[#141A19] hover:bg-white"
            >
              Try the shop demo
            </a>
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="font-semibold text-[#F2B8A6] hover:underline"
            >
              Sign in to your shop ›
            </button>
          </div>
        </div>
        <ul className="flex flex-col gap-3">
          {[
            {
              Icon: Moon,
              t: "Night Shift",
              b: "Automate planning tomorrow’s promos overnight and checking what worked.",
            },
            {
              Icon: Zap,
              t: "Live counter",
              b: "Stamps and offers show up on your dashboard the moment they happen.",
            },
            {
              Icon: Printer,
              t: "Posters and table tents",
              b: "Printed with your QR code in a minute.",
            },
          ].map(({ Icon, t, b }) => (
            <li
              key={t}
              className="flex items-start gap-3 rounded-2xl bg-[#1F2826] px-4 py-3.5 text-sm text-[#C9D4CF]"
            >
              <Icon
                className="mt-0.5 size-4 shrink-0 text-[#E9C9B4]"
                aria-hidden
              />
              <span>
                <b className="mb-0.5 block text-[15px] text-[#F1ECE2]">{t}</b>
                {b}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <footer className="mx-auto mt-16 flex max-w-[1340px] flex-wrap justify-between gap-2 border-t border-[#E8E8ED] px-5 py-6 text-xs text-[#86868B] md:px-12">
        <span>Tapstack is in alpha. Built by Anh Huynh</span>
        <span>The shops above are examples, not real businesses.</span>
        <span>SwiftUI · Next.js · Postgres · Supabase</span>
      </footer>

      <SignInDialog open={open} onClose={close} next={next} />
    </main>
  );
}
