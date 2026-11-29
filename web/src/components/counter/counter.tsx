"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Check, Minus, Plus, ScanLine, X, Receipt, Gift } from "lucide-react";
import {
  findCard,
  giveStamps,
  givePoints,
  redeem,
  redeemLevel,
  undoLast,
  getWaiting,
  useOffer as markOfferUsed,
  type CounterResult,
  type Waiting,
} from "@/app/business/counter/actions";
import { ReceiptScanner } from "@/components/counter/receipt-scanner";
import { describeOffer } from "@/lib/domain/offers";

type Step = "ready" | "found" | "done";

// the counter, one thing at a time: scan → who they are + one big button → done (with undo)
export function Counter() {
  const router = useRouter();
  const params = useSearchParams();
  const input = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<Step>("ready");
  const [r, setR] = useState<CounterResult>({});
  const [n, setN] = useState(1);
  const [bill, setBill] = useState<{ bill: number; key: string | null } | null>(
    null,
  );
  const [typing, setTyping] = useState(false);
  const [typed, setTyped] = useState("");
  const [scanning, setScanning] = useState(false);
  const [done, setDone] = useState<{ title: string; sub: string } | null>(null);
  const [waiting, setWaiting] = useState<Waiting[]>([]);
  const [showWaiting, setShowWaiting] = useState(false);
  const [pending, start] = useTransition();

  const card = r.card;
  const points = card?.earn_type === "spend";
  const mult = card?.multiplier ?? 1;

  // who's waiting, refreshed every 8 seconds
  useEffect(() => {
    let alive = true;
    const tick = async () => {
      const w = await getWaiting();
      if (alive) setWaiting(w);
    };
    tick();
    const id = setInterval(tick, 8000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, []);

  // opened from "Redeem" on the overview with ?member=
  useEffect(() => {
    const m = params.get("member");
    if (m) start(async () => open(await findCard(m)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // done screen goes back to scanning by itself
  useEffect(() => {
    if (step !== "done") return;
    const t = setTimeout(() => reset(), 5000);
    return () => clearTimeout(t);
  }, [step]);

  function open(res: CounterResult) {
    setR(res);
    if (res.card) {
      setStep("found");
      setN(1);
      setBill(null);
      setTyped("");
      setTyping(false);
    }
  }
  function reset() {
    setStep("ready");
    setR({});
    setDone(null);
    setBill(null);
    setTimeout(() => input.current?.focus(), 0);
  }

  const find = (raw: string) =>
    raw.trim() && start(async () => open(await findCard(raw)));

  // esc anywhere = next customer
  useEffect(() => {
    const onKey = (e: KeyboardEvent) =>
      e.key === "Escape" && !scanning && reset();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [scanning]);

  // what the big button will do
  const typedN = Number(typed.replace(/[$,\s]/g, ""));
  const billN = bill?.bill ?? (typing && typedN > 0 ? typedN : null);
  const base = points
    ? billN && card && billN >= card.min_spend
      ? Math.floor(billN * card.points_per_dollar)
      : 0
    : n;
  const add = base * mult;
  const deal = mult > 1 ? ` with the ${mult}x deal` : "";
  const after = (card?.balance ?? 0) + add;

  const give = () =>
    card &&
    start(async () => {
      const res = points
        ? await givePoints(card.member_number, billN!, bill?.key ?? null)
        : await giveStamps(card.member_number, n);
      if (res.error) return setR({ ...r, error: res.error });
      const got = res.added ?? add;
      setR({ ...r, card: res.card, error: undefined });
      setDone({
        title: `+${got} ${points ? "points" : got === 1 ? "stamp" : "stamps"}`,
        sub: points
          ? `${card.member_number} has ${res.card?.balance} points now.`
          : `${card.member_number} is at ${Math.min(res.card?.balance ?? 0, card.stamps_needed)} of ${card.stamps_needed}.`,
      });
      setStep("done");
    });

  const doRedeem = (levelId?: string, name?: string) =>
    card &&
    start(async () => {
      const res = levelId
        ? await redeemLevel(card.member_number, levelId, name!)
        : await redeem(card.member_number);
      if (res.error) return setR({ ...r, error: res.error });
      setR({ ...r, card: res.card, error: undefined });
      setDone({
        title: res.message ?? "Redeemed",
        sub: `${card.member_number} has ${res.card?.balance} ${points ? "points" : "stamps"} left.`,
      });
      setStep("done");
    });

  const spendOffer = (o: NonNullable<CounterResult["offers"]>[number]) =>
    card &&
    start(async () => {
      const res = await markOfferUsed(
        card.member_number,
        o.id,
        o.pending_code,
        billN,
      );
      if (res.error) return setR({ ...r, error: res.error });
      setR({ ...r, ...res, error: undefined });
      setDone({
        title: "Offer used",
        sub: `${o.name} for ${card.member_number}. Their stamps or points still go on as usual.`,
      });
      setStep("done");
    });

  const undo = () =>
    card &&
    start(async () => {
      const res = await undoLast(card.member_number);
      if (res.error) return setDone({ title: "Couldn’t undo", sub: res.error });
      open(res);
    });

  const pickWaiting = (w: Waiting) => {
    setShowWaiting(false);
    if (w.kind !== "transfer" && w.member_number) find(w.member_number);
    else router.push(`/business/counter?transfer=${w.ref}#verify`);
  };

  const ready = !points && card ? card.balance >= card.stamps_needed : false;
  const levels = r.levels ?? [];
  const usable = levels.filter((l) => (card?.balance ?? 0) >= l.points);
  const nextLevel = levels.find((l) => l.points > (card?.balance ?? 0));

  return (
    <div className="flex flex-col items-center gap-5">
      {/* the only extra on screen: who's waiting */}
      <div className="flex w-full justify-end">
        <button
          type="button"
          onClick={() => setShowWaiting((x) => !x)}
          className="flex h-9 items-center gap-2 rounded-full bg-white px-3.5 text-[13px] font-bold shadow-[0_0_0_1px_#E6E3DC] hover:bg-hover"
        >
          <span
            className={`size-2 rounded-full ${waiting.length ? "bg-coral" : "bg-line"}`}
          />
          {waiting.length ? `${waiting.length} waiting` : "No one waiting"}
        </button>
      </div>
      {showWaiting && (
        <div className="flex w-full max-w-[560px] animate-rise flex-col rounded-[18px] bg-white p-2 shadow-[0_0_0_1px_#E6E3DC,0_12px_30px_rgba(30,43,42,.08)]">
          {waiting.length === 0 && (
            <p className="px-3 py-4 text-sm text-muted">
              Nobody right now. When a customer taps “Use reward” or “Verify
              paper card” in the app, they show up here.
            </p>
          )}
          {waiting.map((w) => (
            <button
              key={w.kind + w.ref}
              type="button"
              onClick={() => pickWaiting(w)}
              className="flex items-center gap-3 rounded-xl p-3 text-left hover:bg-hover"
            >
              <span className="flex flex-1 flex-col">
                <span className="text-sm font-bold">
                  {w.kind === "redeem"
                    ? `${w.member_number} wants to use a reward`
                    : w.kind === "offer"
                      ? `${w.member_number} wants to use an offer`
                      : "Paper card to verify"}
                </span>
                <span className="text-xs text-muted">
                  {w.kind === "transfer"
                    ? `Code ${w.ref} · ${w.detail} stamps claimed`
                    : `Code ${w.ref}`}
                </span>
              </span>
              <span className="text-[13px] font-bold">Open →</span>
            </button>
          ))}
        </div>
      )}

      {step === "ready" && (
        <section
          aria-label="Find a customer"
          className="mt-14 flex w-full max-w-[560px] animate-rise flex-col items-center gap-[18px] text-center"
        >
          <h1 className="text-[32px] font-extrabold tracking-tight">
            Scan their card
          </h1>
          <p className="text-[15px] text-muted">
            Or type the member number. The last 4 digits work.
          </p>
          <form
            className="flex w-full gap-2.5"
            onSubmit={(e) => {
              e.preventDefault();
              find(input.current?.value ?? "");
            }}
          >
            <input
              ref={input}
              autoFocus
              aria-label="Member number"
              autoComplete="off"
              className="h-[68px] min-w-0 flex-1 rounded-[18px] border-2 border-ink bg-white px-5 font-mono text-[26px] font-bold tracking-wider outline-none"
            />
            <button
              disabled={pending}
              className="h-[68px] rounded-[18px] bg-ink px-7 text-[17px] font-extrabold text-white hover:bg-[#2E3D3B] disabled:opacity-50"
            >
              {pending ? "…" : "Find"}
            </button>
          </form>
          {r.error && (
            <p className="text-sm font-semibold text-rose-ink">{r.error}</p>
          )}
          <p className="text-xs text-muted">
            USB barcode scanners work here too. They type the number and press
            enter.
          </p>
        </section>
      )}

      {step === "found" && card && (
        <section
          aria-label="Customer"
          className="mt-2 flex w-full max-w-[560px] animate-rise flex-col gap-[22px] rounded-3xl bg-white p-7 shadow-[0_0_0_1px_#E6E3DC,0_16px_40px_rgba(30,43,42,.08)]"
        >
          <div className="flex items-start justify-between">
            <div className="flex flex-col gap-1">
              <span className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-2xl font-bold">
                  {card.member_number}
                </span>
                {r.birthday && (
                  <span className="rounded-full bg-rose-soft px-2.5 py-1 text-[11px] font-bold text-rose-ink">
                    Birthday this week
                  </span>
                )}
                {mult > 1 && (
                  <span className="rounded-full bg-sand-soft px-2.5 py-1 text-[11px] font-bold text-sand-ink">
                    {mult}x deal on
                  </span>
                )}
              </span>
              {card.note && (
                <span className="text-sm text-muted">{card.note}</span>
              )}
            </div>
            <button
              type="button"
              aria-label="Close"
              onClick={reset}
              className="flex size-10 items-center justify-center rounded-xl hover:bg-hover"
            >
              <X className="size-[18px] text-ink-soft" />
            </button>
          </div>

          {/* where their card is, and what this visit adds */}
          {points ? (
            <div className="flex flex-col gap-2.5">
              <div className="flex justify-between text-[13px] font-bold">
                <span>{card.balance} points</span>
                <span className="text-muted">
                  {nextLevel
                    ? `${nextLevel.points - card.balance} to ${nextLevel.name.toLowerCase()}`
                    : "Everything unlocked"}
                </span>
              </div>
              <div className="relative h-3.5 overflow-hidden rounded-full bg-[#EEEDE8]">
                {nextLevel && (
                  <span
                    className="absolute inset-y-0 left-0 bg-[#C9D6CF]"
                    style={{
                      width: `${Math.min(100, (after / nextLevel.points) * 100)}%`,
                    }}
                  />
                )}
                <span
                  className="absolute inset-y-0 left-0 rounded-full bg-ink"
                  style={{
                    width: `${nextLevel ? Math.min(100, (card.balance / nextLevel.points) * 100) : 100}%`,
                  }}
                />
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-2.5">
              <div className="flex justify-between text-[13px] font-bold">
                <span>{card.reward}</span>
                <span className="text-muted">
                  {Math.min(card.balance, card.stamps_needed)} of{" "}
                  {card.stamps_needed}
                </span>
              </div>
              <div
                className="grid gap-2"
                style={{
                  gridTemplateColumns: `repeat(${Math.min(card.stamps_needed, 12)}, minmax(0, 1fr))`,
                }}
              >
                {Array.from(
                  { length: Math.min(card.stamps_needed, 12) },
                  (_, i) => (
                    <span
                      key={i}
                      className={`aspect-square rounded-full ${i < card.balance ? "bg-ink" : i < after ? "bg-[#C9D6CF] ring-2 ring-inset ring-ink" : "bg-[#EEEDE8]"}`}
                    />
                  ),
                )}
              </div>
            </div>
          )}

          {/* the one input */}
          {points ? (
            bill || typing ? (
              <div className="flex flex-col gap-1.5">
                <span className="text-[13px] font-bold">
                  Bill for points, before tip
                </span>
                {typing ? (
                  <input
                    autoFocus
                    inputMode="decimal"
                    value={typed}
                    onChange={(e) => setTyped(e.target.value)}
                    placeholder="38.50"
                    className="h-16 rounded-2xl border-2 border-ink px-5 font-mono text-[28px] font-bold outline-none"
                  />
                ) : (
                  <div className="flex h-16 items-center justify-between rounded-2xl bg-paper px-5">
                    <span className="flex items-center gap-2 font-mono text-[28px] font-bold">
                      <Receipt className="size-5 text-muted" />$
                      {bill!.bill.toFixed(2)}
                    </span>
                    <button
                      type="button"
                      onClick={() => setScanning(true)}
                      className="text-sm font-bold text-muted hover:text-ink"
                    >
                      Rescan
                    </button>
                  </div>
                )}
                {card.min_spend > 0 &&
                  billN !== null &&
                  billN < card.min_spend && (
                    <span className="text-xs font-semibold text-rose-ink">
                      Bills under ${card.min_spend} don’t earn points.
                    </span>
                  )}
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2">
                <button
                  type="button"
                  onClick={() => setScanning(true)}
                  className="flex h-[72px] w-full items-center justify-center gap-3 rounded-[18px] bg-ink text-lg font-extrabold text-white hover:bg-[#2E3D3B]"
                >
                  <ScanLine className="size-6" /> Scan receipt
                </button>
                <button
                  type="button"
                  onClick={() => setTyping(true)}
                  className="text-[13px] font-semibold text-muted hover:text-ink"
                >
                  Can’t scan it? Type the total
                </button>
              </div>
            )
          ) : (
            <div className="flex items-center justify-center gap-[22px]">
              <button
                type="button"
                aria-label="One less"
                disabled={n <= 1}
                onClick={() => setN(n - 1)}
                className="flex size-16 items-center justify-center rounded-[20px] bg-paper hover:bg-hover disabled:opacity-30"
              >
                <Minus className="size-7" />
              </button>
              <span className="flex min-w-[90px] flex-col items-center">
                <span className="text-[56px] font-black leading-none tracking-tight tabular-nums">
                  {n}
                </span>
                <span className="text-[13px] text-muted">bought</span>
              </span>
              <button
                type="button"
                aria-label="One more"
                disabled={n >= card.max_per_visit}
                onClick={() => setN(n + 1)}
                className="flex size-16 items-center justify-center rounded-[20px] bg-paper hover:bg-hover disabled:opacity-30"
              >
                <Plus className="size-7" />
              </button>
            </div>
          )}

          {(!points || billN) && (
            <>
              <p className="text-center text-sm text-ink-soft">
                {points
                  ? add > 0
                    ? `+${add} points${deal}.${nextLevel && after >= nextLevel.points ? ` That unlocks ${nextLevel.name.toLowerCase()}.` : ""}`
                    : "No points for this bill."
                  : after >= card.stamps_needed
                    ? `+${add}${deal}. That fills the card.`
                    : `+${add}${deal} They’ll be at ${after} of ${card.stamps_needed}.`}
              </p>
              <button
                type="button"
                disabled={pending || add < 1}
                onClick={give}
                className="h-16 rounded-[18px] bg-ink text-lg font-extrabold text-white hover:bg-[#2E3D3B] disabled:opacity-40"
              >
                {pending
                  ? "…"
                  : points
                    ? `Give ${add} points`
                    : `Give ${add} ${add === 1 ? "stamp" : "stamps"}`}
              </button>
            </>
          )}
          {r.error && (
            <p className="text-center text-sm font-semibold text-rose-ink">
              {r.error}
            </p>
          )}

          {/* offers they can use right now. the discount goes on the register, this just marks it used */}
          {(r.offers ?? []).map((o) => (
            <div
              key={o.id}
              className="flex items-center gap-3 rounded-2xl border border-[#F1D3C9] bg-white px-4 py-3"
            >
              <span className="flex flex-1 flex-col">
                <span className="text-sm font-extrabold text-rose-ink">
                  {o.name}
                </span>
                <span className="text-xs text-muted">
                  {o.require_code ? (
                    o.pending_code ? (
                      <>
                        Their code:{" "}
                        <b className="font-mono tracking-wider text-ink">
                          {o.pending_code}
                        </b>{" "}
                        · check it matches their phone
                      </>
                    ) : (
                      "Ask them to tap this offer in the app to get a code"
                    )
                  ) : o.name !== describeOffer(o) ? (
                    describeOffer(o)
                  ) : (
                    "Ring it up on your register, then tap Use"
                  )}
                </span>
              </span>
              <button
                type="button"
                disabled={pending || (o.require_code && !o.pending_code)}
                onClick={() => spendOffer(o)}
                className="h-10 rounded-xl bg-coral px-4 text-[13px] font-extrabold text-white disabled:opacity-40"
              >
                Use
              </button>
            </div>
          ))}

          {/* only when there's something to redeem */}
          {ready && (
            <div className="flex items-center gap-3 rounded-2xl bg-[#FBEDE8] px-4 py-3.5">
              <span className="flex flex-1 flex-col">
                <span className="text-sm font-extrabold text-rose-ink">
                  {card.reward} is ready
                </span>
                {card.pending_code && (
                  <span className="text-xs text-rose-ink">
                    Their code:{" "}
                    <b className="font-mono tracking-wider">
                      {card.pending_code}
                    </b>{" "}
                    · check it matches their phone
                  </span>
                )}
              </span>
              <button
                type="button"
                disabled={pending}
                onClick={() => doRedeem()}
                className="h-11 rounded-[14px] bg-coral px-[18px] text-sm font-extrabold text-white"
              >
                Redeem
              </button>
            </div>
          )}
          {points && usable.length > 0 && (
            <div className="flex flex-col gap-2 rounded-2xl bg-[#FBEDE8] px-4 py-3.5">
              <span className="flex items-center gap-2 text-sm font-extrabold text-rose-ink">
                <Gift className="size-4" /> They can use a reward
              </span>
              {card.pending_code && (
                <span className="text-xs text-rose-ink">
                  Their code:{" "}
                  <b className="font-mono tracking-wider">
                    {card.pending_code}
                  </b>{" "}
                  · check it matches their phone
                </span>
              )}
              <div className="flex flex-wrap gap-2">
                {usable.map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    disabled={pending}
                    onClick={() => doRedeem(l.id, l.name)}
                    className="rounded-[12px] bg-coral px-3.5 py-2 text-[13px] font-bold text-white"
                  >
                    {l.name} · {l.points} pts
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {step === "done" && done && (
        <section
          aria-label="Done"
          className="mt-14 flex w-full max-w-[560px] animate-rise flex-col items-center gap-3.5 text-center"
        >
          <span className="flex size-[88px] items-center justify-center rounded-full bg-sage-ink text-white">
            <Check className="size-11" strokeWidth={2.6} />
          </span>
          <h1 className="text-[30px] font-extrabold tracking-tight">
            {done.title}
          </h1>
          <p className="text-[15px] text-muted">{done.sub}</p>
          <div className="mt-2 flex gap-2.5">
            <button
              type="button"
              disabled={pending}
              onClick={undo}
              className="h-12 rounded-[14px] bg-white px-5 text-[15px] font-bold shadow-[0_0_0_1px_#E6E3DC] hover:bg-hover"
            >
              Undo
            </button>
            <button
              type="button"
              onClick={reset}
              className="h-12 rounded-[14px] bg-ink px-[22px] text-[15px] font-extrabold text-white hover:bg-[#2E3D3B]"
            >
              Next customer
            </button>
          </div>
          <p className="text-xs text-muted">
            Goes back to scanning in 5 seconds · Esc works too
          </p>
        </section>
      )}

      {scanning && (
        <ReceiptScanner
          onClose={() => setScanning(false)}
          onDone={(b) => {
            setBill(b);
            setTyping(false);
            setScanning(false);
          }}
        />
      )}
    </div>
  );
}
