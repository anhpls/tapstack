"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, Camera, Store } from "lucide-react";
import { WalletCardView } from "@/components/wallet/wallet-card";
import { Barcode } from "@/components/wallet/barcode";
import { AddProgramSheet } from "@/components/wallet/add-program";
import {
  cardDetails,
  removeCard,
  requestOfferCode,
  requestReward,
  type CardEvent,
  type CardOffer,
} from "@/app/wallet-actions";
import { isReady, readyReward, type WalletCard } from "@/lib/wallet/types";

const GROUPS: WalletCard["group"][] = [
  "Coffee",
  "Boba and bakery",
  "Restaurants",
];
type Tab = "all" | "ready" | "tapstack" | "other";
type Code = { code: string; until: number; total: number; what: string };

export function Wallet({
  cards,
  name,
  greeting,
}: {
  cards: WalletCard[];
  name: string | null;
  greeting: string;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("all");
  const [selId, setSelId] = useState<string | null>(
    () => (cards.find(isReady) ?? cards[0])?.id ?? null,
  );
  const [adding, setAdding] = useState(false);
  const closeAdd = useCallback(() => setAdding(false), []);

  // when a card moves in its stack, glide it from where it was to where it is now
  const cardEls = useRef(new Map<string, HTMLElement>());
  const lastTop = useRef(new Map<string, number>());
  useLayoutEffect(() => {
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    cardEls.current.forEach((el, id) => {
      const top = el.getBoundingClientRect().top + window.scrollY;
      const before = lastTop.current.get(id);
      lastTop.current.set(id, top);
      if (calm || before === undefined || Math.abs(before - top) < 1) return;
      const d = before - top;
      const picked = id === selId;
      el.animate(
        picked
          ? // the picked card lifts out, then settles in front at the bottom
            [{ transform: `translateY(${d}px)` }, { transform: `translateY(${d * 0.35}px) translateX(14px) scale(1.03)`, offset: 0.55 }, { transform: "none" }]
          : [{ transform: `translateY(${d}px)` }, { transform: "none" }],
        { duration: picked ? 620 : 480, easing: "cubic-bezier(.2,.8,.2,1)" },
      );
    });
  }, [selId, tab]);

  const keep = (c: WalletCard) =>
    tab === "all" ||
    (tab === "ready" && isReady(c)) ||
    (tab === "tapstack" && c.source === "tapstack") ||
    (tab === "other" && c.source !== "tapstack");
  const ready = cards.filter(isReady);
  const sel = cards.find((c) => c.id === selId) ?? null;
  const tabs: [Tab, string, number][] = [
    ["all", "All", cards.length],
    ["ready", "Ready", ready.length],
    [
      "tapstack",
      "On Tapstack",
      cards.filter((c) => c.source === "tapstack").length,
    ],
    [
      "other",
      "Your other cards",
      cards.filter((c) => c.source !== "tapstack").length,
    ],
  ];

  return (
    <div className="relative">
      {/* soft color wash, same as the landing */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[900px] opacity-70 blur-[40px]"
        style={{
          background:
            "radial-gradient(35% 45% at 70% 30%,#FCDCC6,transparent 70%),radial-gradient(30% 40% at 25% 60%,#D7E0DD,transparent 70%)",
        }}
      />

      <section className="relative mx-auto flex max-w-[1340px] flex-wrap items-end justify-between gap-6 px-5 pt-14 md:px-12 md:pt-16">
        <div>
          <h1 className="ld-in font-display text-5xl font-extrabold leading-[0.96] tracking-[-0.04em] md:text-[76px]">
            {name ? (
              <>
                {greeting},
                <br />
                <span className="bg-gradient-to-r from-[#F2A47C] via-[#E07F50] to-[#C9583F] bg-clip-text text-transparent">
                  {name}.
                </span>
              </>
            ) : (
              // demo guest: no name to show, and no gradient
              <>{greeting}!</>
            )}
          </h1>
          <p
            className="ld-in mt-3.5 text-lg font-medium text-[#6E6E73] md:text-xl"
            style={{ animationDelay: "0.15s" }}
          >
            {cards.length === 0
              ? "Your stack is empty. Find a shop to start."
              : `${cards.length} membership${cards.length === 1 ? "" : "s"} in one stack · ${ready.length} reward${ready.length === 1 ? "" : "s"} ready`}
          </p>
        </div>
        {ready.length > 0 && (
          <div
            className="ld-in flex max-w-[480px] flex-wrap justify-end gap-2"
            style={{ animationDelay: "0.25s" }}
          >
            {ready.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelId(c.id)}
                className="flex h-11 items-center gap-2.5 rounded-full bg-white/85 pl-2 pr-4 text-[13.5px] font-semibold shadow-[0_12px_30px_-12px_rgba(50,30,20,0.25),0_0_0_1px_rgba(0,0,0,0.05)] backdrop-blur-md transition-transform hover:-translate-y-0.5"
              >
                <span
                  className="size-7 rounded-[9px]"
                  style={{ background: c.color }}
                />
                {c.name} · {readyReward(c).toLowerCase()}
              </button>
            ))}
          </div>
        )}
      </section>

      {cards.length === 0 ? (
        <EmptyStack onAdd={() => setAdding(true)} />
      ) : (
        <section className="relative mx-auto grid max-w-[1340px] gap-10 px-5 pb-16 pt-10 md:px-12 lg:grid-cols-[400px_minmax(0,1fr)] lg:gap-14">
          {/* the stack */}
          <div className="ld-in" style={{ animationDelay: "0.3s" }}>
            <div className="mb-5 flex flex-wrap gap-1.5" role="tablist">
              {tabs.map(([k, l, n]) => (
                <button
                  key={k}
                  type="button"
                  role="tab"
                  aria-selected={tab === k}
                  onClick={() => setTab(k)}
                  className={`h-9 rounded-full border px-3.5 text-[13px] font-semibold ${tab === k ? "border-[#1D1D1F] bg-[#1D1D1F] text-white" : "border-[#E6E3DC] bg-white/80 text-[#515154] hover:border-[#1D1D1F]"}`}
                >
                  {l} {n}
                </button>
              ))}
            </div>
            {GROUPS.map((g) => {
              const all = cards.filter((c) => c.group === g && keep(c));
              // the picked card moves to the bottom of its stack: fully in view, and every other card's title still shows above it
              const list = [...all.filter((c) => c.id !== selId), ...all.filter((c) => c.id === selId)];
              if (!all.length) return null;
              return (
                <div key={g} className="mb-6">
                  <p className="mb-2.5 flex items-baseline justify-between font-display text-[15px] font-extrabold">
                    {g}
                    <span className="font-sans text-xs font-medium text-[#86868B]">
                      {list.length} card{list.length === 1 ? "" : "s"}
                    </span>
                  </p>
                  {/* cards overlap like the app's collapsed stack */}
                  <div className="flex flex-col [&>*+*]:-mt-[150px] max-sm:[&>*+*]:-mt-[130px]">
                    {list.map((c, i) => (
                      <button
                        key={c.id}
                        ref={(el) => {
                          if (el) cardEls.current.set(c.id, el);
                          else cardEls.current.delete(c.id);
                        }}
                        type="button"
                        onClick={() => setSelId(c.id)}
                        aria-pressed={c.id === selId}
                        className={`relative block w-full transition-transform duration-500 ease-[cubic-bezier(.2,.8,.2,1)] hover:-translate-y-1.5 ${c.id === selId ? "drop-shadow-[0_18px_24px_rgba(0,0,0,0.18)]" : ""}`}
                        style={{ zIndex: i + 1 }}
                      >
                        <WalletCardView c={c} />
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
            <div className="mt-2 grid grid-cols-3 gap-2.5">
              <Link
                href="/explore"
                className="flex h-16 flex-col items-center justify-center gap-0.5 rounded-2xl border-[1.5px] border-dashed border-[#D9CFC6] bg-white/70 text-center text-[12.5px] font-bold text-[#515154] hover:border-[#1D1D1F]"
              >
                <Store className="size-4" aria-hidden />
                Join a shop
              </Link>
              <button
                type="button"
                onClick={() => setAdding(true)}
                className="flex h-16 flex-col items-center justify-center gap-0.5 rounded-2xl border-[1.5px] border-dashed border-[#D9CFC6] bg-white/70 text-[12.5px] font-bold text-[#515154] hover:border-[#1D1D1F]"
              >
                <Plus className="size-4" aria-hidden />
                Add a member card
              </button>
              <div className="flex h-16 flex-col items-center justify-center gap-0.5 rounded-2xl border-[1.5px] border-dashed border-[#E9E3DD] text-center text-[12.5px] font-bold text-[#AEAEB2]">
                <Camera className="size-4" aria-hidden />
                Paper card: in the app
              </div>
            </div>
          </div>

          {/* the open card */}
          <div className="ld-in min-w-0" style={{ animationDelay: "0.4s" }}>
            {sel && (
              <Spotlight
                key={sel.id}
                c={sel}
                onRemoved={() => {
                  setSelId(null);
                  router.refresh();
                }}
              />
            )}
          </div>
        </section>
      )}

      <AddProgramSheet open={adding} onClose={closeAdd} />
    </div>
  );
}

function EmptyStack({ onAdd }: { onAdd: () => void }) {
  return (
    <section className="relative mx-auto flex max-w-[1340px] flex-wrap gap-3 px-5 pb-20 pt-10 md:px-12">
      <Link
        href="/explore"
        className="flex h-14 items-center rounded-full bg-[#1D1D1F] px-7 text-base font-semibold text-white hover:bg-black"
      >
        Find shops on Tapstack
      </Link>
      <button
        type="button"
        onClick={onAdd}
        className="h-14 rounded-full bg-[#F5EEE9] px-7 text-base font-semibold hover:bg-[#EFE4DC]"
      >
        Add a card you already have
      </button>
    </section>
  );
}

// the chosen card: what you can do with it right now
function Spotlight({ c, onRemoved }: { c: WalletCard; onRemoved: () => void }) {
  const [details, setDetails] = useState<{
    offers: CardOffer[];
    history: CardEvent[];
  } | null>(null);
  const [code, setCode] = useState<Code | null>(null);
  const [showCard, setShowCard] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [now, setNow] = useState(0);
  const tick = useRef<ReturnType<typeof setInterval>>(undefined);

  // offers and history load when a tapstack card opens
  useEffect(() => {
    if (c.source !== "tapstack") return;
    let live = true;
    cardDetails(c.id).then((d) => live && setDetails(d));
    return () => {
      live = false;
    };
  }, [c.id, c.source]);

  // countdown for an open code
  useEffect(() => {
    if (!code) return;
    tick.current = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(tick.current);
  }, [code]);

  const left = code ? Math.max(0, Math.round((code.until - now) / 1000)) : 0;
  const ready = isReady(c);

  const takeReward = () =>
    start(async () => {
      setError(null);
      const r = await requestReward(c.id);
      if (r.error || !r.code)
        return setError(r.error ?? "Couldn’t get a code. Try again.");
      setCode({
        code: r.code,
        until: Date.now() + 5 * 60_000,
        total: 300,
        what: c.reward.toLowerCase(),
      });
      setNow(Date.now());
    });
  const takeOffer = (o: CardOffer) =>
    start(async () => {
      setError(null);
      const r = await requestOfferCode(c.id, o.id);
      if (r.error || !r.code)
        return setError(r.error ?? "Couldn’t get a code. Try again.");
      setCode({
        code: r.code,
        until: Date.now() + 10 * 60_000,
        total: 600,
        what: o.title.toLowerCase(),
      });
      setNow(Date.now());
    });
  const remove = () =>
    start(async () => {
      const err = await removeCard(c.id, c.source);
      if (err) return setError(err);
      onRemoved();
    });

  const when = (iso: string) =>
    new Date(iso).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    });

  return (
    <div className="flex flex-col gap-5">
      <div className="max-w-[560px]">
        <WalletCardView c={c} shine className="!rounded-[22px] !px-7 !py-6" />
      </div>
      <div className="flex max-w-[560px] justify-between px-1 text-[13px] text-[#86868B]">
        <span>
          {c.source === "tapstack"
            ? `${c.group} · on Tapstack`
            : c.source === "paper"
              ? "Scanned from a paper card"
              : "Added by you"}
        </span>
        {c.memberNumber && <span className="font-mono">{c.memberNumber}</span>}
      </div>

      {c.source === "program" && c.code && (
        <>
          <div className="flex max-w-[560px] flex-col items-center gap-2.5 rounded-[22px] bg-white p-6 shadow-[0_0_0_1px_rgba(0,0,0,0.05)]">
            {c.codeFormat === "barcode" && <Barcode value={c.code} />}
            <span
              className={`font-mono tracking-[0.18em] ${c.codeFormat === "barcode" ? "text-[15px]" : "text-3xl font-bold"}`}
            >
              {c.code}
            </span>
            <span className="text-[13px] text-[#86868B]">
              {c.codeFormat === "phone"
                ? "Give this number at the register"
                : "Show this at the register"}
            </span>
          </div>
          <p className="max-w-[560px] rounded-[18px] bg-[#F6F5F1] px-4 py-3.5 text-[13px] leading-relaxed text-[#515154]">
            Your points for {c.name} live in its own app. Tapstack keeps the
            card here with your other memberships so it’s one place to check.
          </p>
        </>
      )}

      {c.source === "paper" && (
        <p className="max-w-[560px] rounded-[18px] bg-[#F6F5F1] px-4 py-3.5 text-[13px] leading-relaxed text-[#515154]">
          These stamps came from a paper card and count once the shop checks it.
          Finish moving it over in the Tapstack iPhone app.
        </p>
      )}

      {c.source === "tapstack" && (
        <>
          <div className="flex flex-wrap items-center gap-3">
            {ready && c.kind === "stamps" && (
              <button
                type="button"
                onClick={takeReward}
                disabled={pending}
                className="h-[54px] rounded-full bg-[#1D1D1F] px-7 text-base font-semibold text-white hover:bg-black disabled:opacity-60"
              >
                Use my {c.reward.toLowerCase()}
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowCard((v) => !v)}
              className="h-[54px] rounded-full bg-[#F5EEE9] px-7 text-base font-semibold hover:bg-[#EFE4DC]"
            >
              {showCard ? "Hide my card" : "Show my card at the counter"}
            </button>
          </div>
          {ready && c.kind === "points" && (
            <p className="-mt-1 text-sm text-[#6E6E73]">
              Show your card at the counter and staff will let you pick a
              reward.
            </p>
          )}
          {error && (
            <p className="text-sm font-semibold text-[#9A4A38]">{error}</p>
          )}

          {code && left > 0 && (
            <div
              className="ld-pop flex max-w-[560px] items-center gap-5 rounded-[26px] bg-white/90 px-6 py-5 shadow-[0_30px_60px_-20px_rgba(50,30,20,0.25),0_0_0_1px_rgba(0,0,0,0.05)] backdrop-blur-xl"
              aria-live="polite"
            >
              <span
                className="flex size-16 shrink-0 items-center justify-center rounded-full"
                style={{
                  background: `conic-gradient(#D47058 ${(left / code.total) * 100}%, #F2E6DF 0)`,
                }}
              >
                <span className="flex size-12 items-center justify-center rounded-full bg-white text-[13px] font-extrabold">
                  {Math.ceil(left / 60)}m
                </span>
              </span>
              <span>
                <span className="block font-mono text-5xl font-extrabold leading-none tracking-[0.25em]">
                  {code.code}
                </span>
                <span className="mt-2 block text-sm text-[#6E6E73]">
                  Show this to staff for {code.what}.
                </span>
              </span>
            </div>
          )}

          {showCard && c.memberNumber && (
            <div className="ld-pop flex max-w-[560px] flex-col items-center gap-2.5 rounded-[22px] bg-white p-6 shadow-[0_0_0_1px_rgba(0,0,0,0.05)]">
              <Barcode value={c.memberNumber} />
              <span className="font-mono text-[15px] tracking-[0.18em]">
                {c.memberNumber}
              </span>
              <span className="text-[13px] text-[#86868B]">
                Staff can scan this, or type the last 4:{" "}
                {c.memberNumber.slice(-4)}
              </span>
            </div>
          )}

          <div className="grid gap-4 xl:grid-cols-[1.2fr_1fr]">
            <div className="flex flex-col gap-2.5 rounded-3xl bg-white/85 p-5 shadow-[0_0_0_1px_rgba(0,0,0,0.05)] backdrop-blur-md">
              <h3 className="font-display text-lg font-extrabold tracking-tight">
                Offers at {c.name}
              </h3>
              {!details && (
                <p className="text-[13px] text-[#AEAEB2]">Loading…</p>
              )}
              {details?.offers.length === 0 && (
                <p className="text-[13px] text-[#AEAEB2]">
                  Nothing running right now.
                </p>
              )}
              {details?.offers.map((o) => (
                <div
                  key={o.id}
                  className="flex items-center gap-3 rounded-2xl bg-[#FBFAF8] px-3.5 py-3"
                >
                  {/* tinted, not solid, so the text reads on any shop color */}
                  <span
                    className="flex size-10 shrink-0 items-center justify-center rounded-xl text-[13px] font-extrabold text-[#1F2433] shadow-[inset_0_0_0_1px_rgba(0,0,0,0.06)]"
                    style={{ background: `${c.color}2E` }}
                  >
                    {o.stub}
                  </span>
                  <span className="min-w-0 flex-1">
                    <b className="block truncate text-sm">{o.title}</b>
                    <span className="text-xs text-[#86868B]">
                      until {when(o.endsAt)}
                    </span>
                  </span>
                  {o.needsCode ? (
                    <button
                      type="button"
                      onClick={() => takeOffer(o)}
                      disabled={pending}
                      className="h-[34px] rounded-full bg-[#1D1D1F] px-3.5 text-xs font-bold text-white disabled:opacity-60"
                    >
                      Use
                    </button>
                  ) : (
                    <span className="text-xs text-[#86868B]">
                      Show your card
                    </span>
                  )}
                </div>
              ))}
            </div>
            <div className="flex flex-col gap-2 rounded-3xl bg-white/85 p-5 shadow-[0_0_0_1px_rgba(0,0,0,0.05)] backdrop-blur-md">
              <h3 className="font-display text-lg font-extrabold tracking-tight">
                Recently
              </h3>
              {details?.history.length === 0 && (
                <p className="text-[13px] text-[#AEAEB2]">No visits yet.</p>
              )}
              {details?.history.map((h, i) => (
                <div key={i} className="flex items-start gap-3 text-[13.5px]">
                  <span
                    className="mt-[5px] size-2 shrink-0 rounded-full"
                    style={{ background: c.color }}
                  />
                  {h.text}
                  <span className="ml-auto text-xs text-[#86868B]">
                    {when(h.at)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
      {/* take it out of the stack, with a second tap to be sure */}
      <div className="flex max-w-[560px] flex-wrap items-center gap-3 border-t border-[#F0EDE9] pt-4 text-[13px]">
        {confirming ? (
          <>
            <span className="text-[#515154]">
              {c.source === "tapstack" ? `Remove ${c.name}? Your stamps are kept if you join again.` : `Remove ${c.name} from your stack?`}
            </span>
            <button type="button" onClick={remove} disabled={pending} className="ml-auto h-9 rounded-full bg-[#9A4A38] px-4 font-semibold text-white disabled:opacity-60">
              {pending ? "Removing…" : "Remove"}
            </button>
            <button type="button" onClick={() => setConfirming(false)} className="h-9 rounded-full px-3 font-semibold text-[#515154] hover:bg-[#F5F3F0]">
              Cancel
            </button>
          </>
        ) : (
          <button type="button" onClick={() => setConfirming(true)} className="font-semibold text-[#9A4A38] hover:underline">
            Remove from my stack
          </button>
        )}
        {error && confirming && <span className="w-full font-semibold text-[#9A4A38]">{error}</span>}
      </div>
    </div>
  );
}
