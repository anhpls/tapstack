"use client";

import { useCallback, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search, X } from "lucide-react";
import { isDark } from "@/lib/utils/color";
import { joinShop } from "@/app/wallet-actions";
import { AddProgramSheet } from "@/components/wallet/add-program";
import type { ExploreShop } from "@/lib/data/explore";

// big programs people already carry. initials stand in until partners share their logos
const BRANDS = [
  {
    name: "Starbucks Rewards",
    mono: "SR",
    color: "#1E3932",
    category: "cafe",
    d: "Coffee · national",
    prog: "Stars toward drinks and food",
  },
  {
    name: "CAVA Rewards",
    mono: "CA",
    color: "#E7DCC8",
    category: "restaurant",
    d: "Mediterranean · national",
    prog: "Points toward free bowls",
  },
  {
    name: "85°C Bakery",
    mono: "85",
    color: "#2F4A7A",
    category: "bakery",
    d: "Bakery café · West Coast",
    prog: "Member points on every order",
  },
  {
    name: "Sweetgreen",
    mono: "SG",
    color: "#D9E8CF",
    category: "restaurant",
    d: "Salads · national",
    prog: "Rewards and member deals",
  },
  {
    name: "Panera",
    mono: "PN",
    color: "#5E7A3A",
    category: "bakery",
    d: "Bakery café · national",
    prog: "MyPanera rewards",
  },
  {
    name: "Gong Cha",
    mono: "GC",
    color: "#8B1E2E",
    category: "boba",
    d: "Boba · national",
    prog: "Points toward free drinks",
  },
  {
    name: "Dutch Bros",
    mono: "DB",
    color: "#1F3B6E",
    category: "cafe",
    d: "Coffee · West",
    prog: "Points and member drinks",
  },
  {
    name: "Chipotle",
    mono: "CH",
    color: "#451400",
    category: "restaurant",
    d: "Mexican · national",
    prog: "Points toward entrées",
  },
];
const CATS: [string, string][] = [
  ["all", "All"],
  ["cafe", "Coffee"],
  ["boba", "Boba"],
  ["bakery", "Bakery"],
  ["restaurant", "Restaurants"],
];
const KIND: Record<string, string> = {
  cafe: "Café",
  boba: "Boba",
  bakery: "Bakery",
  restaurant: "Restaurant",
};
const initials = (n: string) =>
  n
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

// a monogram tile: brand color as a soft gradient, glossy top, crisp inner ring, initials set tight
function Logo({
  color,
  text,
  size = 64,
}: {
  color: string;
  text: string;
  size?: number;
}) {
  const ink = isDark(color) ? "#FFFFFF" : "#1F2433";
  return (
    <span
      className="relative flex shrink-0 items-center justify-center overflow-hidden font-display font-extrabold"
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.3,
        background: `linear-gradient(145deg, color-mix(in srgb, ${color} 82%, white) 0%, ${color} 48%, color-mix(in srgb, ${color} 80%, black) 100%)`,
        color: ink,
        fontSize: size * (text.length > 1 ? 0.34 : 0.42),
        letterSpacing: "-0.04em",
        boxShadow: `inset 0 0 0 1px rgba(255,255,255,.28), inset 0 -${size * 0.06}px ${size * 0.12}px rgba(0,0,0,.10), 0 ${size * 0.12}px ${size * 0.28}px -${size * 0.1}px color-mix(in srgb, ${color} 60%, black)`,
      }}
    >
      {/* gloss on the top half */}
      <span
        aria-hidden
        className="absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/30 to-white/0"
      />
      {/* thin inner ring, like a pressed badge */}
      <span
        aria-hidden
        className="absolute rounded-[inherit]"
        style={{
          inset: size * 0.08,
          borderRadius: size * 0.22,
          boxShadow: `inset 0 0 0 1px ${ink === "#FFFFFF" ? "rgba(255,255,255,.18)" : "rgba(31,36,51,.12)"}`,
        }}
      />
      <span
        className="relative"
        style={{
          textShadow: ink === "#FFFFFF" ? "0 1px 2px rgba(0,0,0,.25)" : "none",
        }}
      >
        {text}
      </span>
    </span>
  );
}

export function Explore({
  shops,
  programNames,
}: {
  shops: ExploreShop[];
  programNames: string[];
}) {
  const router = useRouter();
  const [cat, setCat] = useState("all");
  const [q, setQ] = useState("");
  const [joinFor, setJoinFor] = useState<ExploreShop | null>(null);
  const [brandFor, setBrandFor] = useState<(typeof BRANDS)[number] | null>(
    null,
  );
  const [addFor, setAddFor] = useState<{
    name: string;
    category: string;
    color: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const closeAdd = useCallback(() => setAddFor(null), []);

  const match = useCallback(
    (name: string, category: string) =>
      (cat === "all" || category === cat) &&
      name.toLowerCase().includes(q.trim().toLowerCase()),
    [cat, q],
  );
  const local = useMemo(
    () => shops.filter((s) => match(s.name, s.category)),
    [shops, match],
  );
  const brands = BRANDS.filter((b) => match(b.name, b.category));
  const mine = [
    ...shops
      .filter((s) => s.joined)
      .map((s) => ({
        key: s.id,
        name: s.name,
        color: s.color,
        text: initials(s.name),
      })),
    ...BRANDS.filter((b) => programNames.includes(b.name.toLowerCase())).map(
      (b) => ({ key: b.name, name: b.name, color: b.color, text: b.mono }),
    ),
  ];

  const join = (s: ExploreShop) =>
    start(async () => {
      setError(null);
      const err = await joinShop(s.id);
      if (err) return setError(err);
      setJoinFor(null);
      router.refresh();
    });

  const tile =
    "flex flex-col gap-3 rounded-3xl bg-white p-5 text-left shadow-[0_0_0_1px_rgba(0,0,0,0.06)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_24px_50px_-20px_rgba(50,30,20,0.3),0_0_0_1px_rgba(0,0,0,0.06)]";

  return (
    <div className="relative">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[700px] opacity-75 blur-[40px]"
        style={{
          background:
            "radial-gradient(35% 45% at 70% 25%,#FCDCC6,transparent 70%),radial-gradient(30% 40% at 20% 45%,#D7E0DD,transparent 70%)",
        }}
      />

      <section className="relative flex flex-col items-center gap-5 px-5 pt-16 text-center md:pt-20">
        <h1 className="ld-in font-display text-5xl font-extrabold leading-[0.96] tracking-[-0.04em] md:text-[80px]">
          Every rewards program.
          <br />
          <span className="bg-gradient-to-r from-[#F2A47C] via-[#E07F50] to-[#C9583F] bg-clip-text text-transparent">
            One place.
          </span>
        </h1>
        <p
          className="ld-in max-w-[620px] text-lg font-medium leading-relaxed text-[#6E6E73] md:text-xl"
          style={{ animationDelay: "0.15s" }}
        >
          Join local shops on Tapstack in one tap, or add the programs you
          already use. Everything shows up in your stack.
        </p>
        <label
          className="ld-in flex h-[60px] w-full max-w-[640px] items-center gap-3 rounded-full bg-white px-6 shadow-[0_20px_50px_-12px_rgba(50,30,20,0.22),0_0_0_1px_rgba(0,0,0,0.06)]"
          style={{ animationDelay: "0.25s" }}
        >
          <Search className="size-5 text-[#86868B]" aria-hidden />
          <span className="sr-only">Search</span>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search cafés, boba, bakeries, restaurants…"
            className="h-full flex-1 bg-transparent text-[17px] outline-none placeholder:text-[#86868B]"
          />
        </label>
        <div
          className="ld-in flex flex-wrap justify-center gap-2"
          style={{ animationDelay: "0.3s" }}
        >
          {CATS.map(([k, l]) => (
            <button
              key={k}
              type="button"
              onClick={() => setCat(k)}
              className={`h-[38px] rounded-full border px-4 text-[13px] font-semibold ${cat === k ? "border-[#1D1D1F] bg-[#1D1D1F] text-white" : "border-[#E6E3DC] bg-white/85 text-[#515154] hover:border-[#1D1D1F]"}`}
            >
              {l}
            </button>
          ))}
        </div>
      </section>

      <div className="relative mx-auto max-w-[1340px] px-5 pb-20 md:px-12">
        {mine.length > 0 && (
          <section className="pt-12">
            <div className="mb-4 flex items-baseline justify-between">
              <h2 className="font-display text-[30px] font-extrabold tracking-tight">
                In your stack
              </h2>
              <span className="text-[13px] text-[#86868B]">
                {mine.length} programs
              </span>
            </div>
            <div className="flex flex-wrap gap-3.5">
              {mine.map((m) => (
                <Link
                  key={m.key}
                  href="/"
                  className="flex items-center gap-3 rounded-[20px] bg-white/90 py-3 pl-3 pr-5 shadow-[0_12px_30px_-14px_rgba(50,30,20,0.25),0_0_0_1px_rgba(0,0,0,0.05)]"
                >
                  <Logo color={m.color} text={m.text} size={48} />
                  <b className="text-sm">{m.name}</b>
                </Link>
              ))}
            </div>
          </section>
        )}

        <section className="pt-12">
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-[30px] font-extrabold tracking-tight">
              On Tapstack
            </h2>
            <span className="text-[13px] text-[#86868B]">
              Join in one tap. No new app.
            </span>
          </div>
          {local.length === 0 ? (
            <p className="text-sm text-[#86868B]">
              No Tapstack shops match that yet.
            </p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {local.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => !s.joined && setJoinFor(s)}
                  className={tile}
                >
                  <Logo color={s.color} text={initials(s.name)} />
                  <span className="self-start rounded-full bg-[#FFF1E8] px-2 py-0.5 text-[10.5px] font-bold text-[#B5543C]">
                    ● Tapstack
                  </span>
                  <b className="font-display text-[17px] font-extrabold tracking-tight">
                    {s.name}
                  </b>
                  <span className="-mt-2 text-[12.5px] text-[#86868B]">
                    {KIND[s.category] ?? "Shop"}
                    {s.address ? ` · ${s.address}` : ""}
                  </span>
                  <span className="text-[12.5px] leading-snug text-[#515154]">
                    {s.program}
                  </span>
                  <span
                    className={`mt-auto flex h-[38px] items-center justify-center rounded-full text-[13px] font-bold ${s.joined ? "bg-[#E4EEE7] text-[#2F6B4A]" : "bg-[#1D1D1F] text-white"}`}
                  >
                    {s.joined ? "In your stack ✓" : "Join"}
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="pt-12">
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-[30px] font-extrabold tracking-tight">
              Add a program you already use
            </h2>
            <span className="text-[13px] text-[#86868B]">
              Keep their member card in your stack
            </span>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {brands.map((b) => {
              const have = programNames.includes(b.name.toLowerCase());
              return (
                <button
                  key={b.name}
                  type="button"
                  onClick={() => !have && setBrandFor(b)}
                  className={tile}
                >
                  <Logo color={b.color} text={b.mono} />
                  <span className="self-start rounded-full bg-[#EEF1F4] px-2 py-0.5 text-[10.5px] font-bold text-[#3D5568]">
                    Member card
                  </span>
                  <b className="font-display text-[17px] font-extrabold tracking-tight">
                    {b.name}
                  </b>
                  <span className="-mt-2 text-[12.5px] text-[#86868B]">
                    {b.d}
                  </span>
                  <span className="text-[12.5px] leading-snug text-[#515154]">
                    {b.prog}
                  </span>
                  <span
                    className={`mt-auto flex h-[38px] items-center justify-center rounded-full text-[13px] font-bold ${have ? "bg-[#E4EEE7] text-[#2F6B4A]" : "bg-[#F5EEE9] text-[#1D1D1F]"}`}
                  >
                    {have ? "In your stack ✓" : "Add card"}
                  </span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() =>
                setAddFor({
                  name: "",
                  category: cat === "all" ? "cafe" : cat,
                  color: "#1D1D1F",
                })
              }
              className={`${tile} items-center justify-center border-[1.5px] border-dashed border-[#D9CFC6] bg-white/60 text-center shadow-none`}
            >
              <span className="font-display text-[17px] font-extrabold">
                Something else?
              </span>
              <span className="text-[12.5px] text-[#86868B]">
                Add any member card with a number or barcode
              </span>
            </button>
          </div>
          <p className="mt-5 text-xs text-[#AEAEB2]">
            Brand tiles use initials as stand-ins. Tapstack isn’t partnered with
            these brands yet, so your points stay in their apps.
          </p>
        </section>
      </div>

      {/* join a tapstack shop */}
      {joinFor && (
        <Sheet onClose={() => setJoinFor(null)}>
          <Logo color={joinFor.color} text={initials(joinFor.name)} size={76} />
          <h3 className="font-display text-[26px] font-extrabold tracking-tight">
            Join {joinFor.name}
          </h3>
          <p className="text-[14.5px] leading-relaxed text-[#6E6E73]">
            {joinFor.program}. Your card goes straight into your stack.
          </p>
          <ul className="flex w-full flex-col gap-2 rounded-[18px] bg-[#FBFAF8] px-4 py-3.5 text-left text-[13.5px]">
            <li>✓ Earn at the counter with your Tapstack card</li>
            <li>✓ See their offers and deals</li>
            <li>✓ Leave any time</li>
          </ul>
          {error && (
            <p className="text-sm font-semibold text-[#9A4A38]">{error}</p>
          )}
          <button
            type="button"
            disabled={pending}
            onClick={() => join(joinFor)}
            className="h-[54px] w-full rounded-full px-8 font-semibold disabled:opacity-60"
            style={{
              background: joinFor.color,
              color: isDark(joinFor.color) ? "#fff" : "#1F2433",
            }}
          >
            {pending ? "Joining…" : `Join ${joinFor.name}`}
          </button>
          <span className="text-[11.5px] text-[#AEAEB2]">
            Free. The shop sees your member number, not your email.
          </span>
        </Sheet>
      )}

      {/* another brand: honest about what tapstack can do today */}
      {brandFor && (
        <Sheet onClose={() => setBrandFor(null)}>
          <Logo color={brandFor.color} text={brandFor.mono} size={76} />
          <h3 className="font-display text-[26px] font-extrabold tracking-tight">
            Add your {brandFor.name} card
          </h3>
          <p className="text-[14.5px] leading-relaxed text-[#6E6E73]">
            Tapstack can’t sign in to {brandFor.name} yet. Add your member
            number or barcode and it’ll be ready at their register, next to all
            your other cards.
          </p>
          <ul className="flex w-full flex-col gap-2 rounded-[18px] bg-[#FBFAF8] px-4 py-3.5 text-left text-[13.5px]">
            <li>✓ Find the number in their app or on your card</li>
            <li>✓ Barcode ready at the register</li>
            <li>✓ Points still live in their app</li>
          </ul>
          <button
            type="button"
            onClick={() => {
              setAddFor({
                name: brandFor.name,
                category: brandFor.category,
                color: brandFor.color,
              });
              setBrandFor(null);
            }}
            className="h-13.5 w-full rounded-full px-8 font-semibold"
            style={{
              background: brandFor.color,
              color: isDark(brandFor.color) ? "#fff" : "#1F2433",
            }}
          >
            Add my member card
          </button>
          <span className="text-[11.5px] text-[#AEAEB2]">
            Nothing is shared with {brandFor.name}.
          </span>
        </Sheet>
      )}

      <AddProgramSheet
        open={!!addFor}
        onClose={closeAdd}
        preset={addFor ?? undefined}
      />
    </div>
  );
}

function Sheet({
  children,
  onClose,
}: {
  children: React.ReactNode;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto px-4 pt-[12vh]">
      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className="fixed inset-0 cursor-default bg-[#F5F0EC]/55 backdrop-blur-xl"
      />
      <div
        role="dialog"
        aria-modal="true"
        className="ld-pop relative flex w-full max-w-[440px] flex-col items-center gap-3.5 rounded-[30px] bg-white px-8 pb-7 pt-9 text-center shadow-[0_40px_100px_-20px_rgba(50,30,20,0.3),0_0_0_1px_rgba(0,0,0,0.04)]"
      >
        <button
          type="button"
          aria-label="Close"
          onClick={onClose}
          className="absolute right-4 top-4 flex size-8 items-center justify-center rounded-full bg-[#F5F5F7] text-[#6E6E73]"
        >
          <X className="size-4" />
        </button>
        {children}
      </div>
    </div>
  );
}
