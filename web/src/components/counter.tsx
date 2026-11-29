"use client";

import { useRef, useState, useTransition, useEffect } from "react";
import {
  findCard,
  giveStamps,
  redeem,
  type CounterResult,
} from "@/app/business/counter/actions";
import { useSearchParams } from "next/navigation";

export function Counter() {
  const [result, setResult] = useState<CounterResult>({});
  const [count, setCount] = useState(1);
  const [pending, startTransition] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);
  const params = useSearchParams();

  const card = result.card;
  const ready = card ? card.balance >= card.stamps_needed : false;

  const run = (fn: () => Promise<CounterResult>) =>
    startTransition(async () => setResult(await fn()));
  // opened from "Redeem" on the overview? fill in the member and look them up
  useEffect(() => {
    const member = params.get("member");
    if (member && inputRef.current) {
      inputRef.current.value = member;
      run(() => findCard(member));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // only when the page opens
  // clear everything and get ready for the next person
  const next = () => {
    setResult({});
    setCount(1);
    if (inputRef.current) inputRef.current.value = "";
    inputRef.current?.focus();
  };

  return (
    <div className="mt-6 max-w-xl space-y-4">
      {/* scanners type the number + press enter, so a plain form just works */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const value = inputRef.current?.value ?? "";
          if (value.trim()) {
            setCount(1);
            run(() => findCard(value));
          }
        }}
        className="flex gap-2"
      >
        <input
          ref={inputRef}
          autoFocus
          inputMode="numeric"
          placeholder="Member number or scan"
          className="flex-1 rounded-2xl border border-line bg-white px-4 py-3 font-mono text-lg"
        />
        <button
          disabled={pending}
          className="rounded-2xl bg-ink px-5 font-bold text-white disabled:opacity-50"
        >
          Find
        </button>
      </form>

      {result.error && (
        <p className="text-sm font-semibold text-rose-ink">{result.error}</p>
      )}

      {card && (
        <div className="space-y-5 rounded-2xl border border-line bg-white p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="font-mono text-lg font-semibold">
                {card.member_number}
              </p>
              <p className="text-sm text-muted">Reward: {card.reward}</p>
            </div>
            <p className="text-3xl font-bold tabular-nums">
              {card.balance}
              <span className="text-lg text-muted">/{card.stamps_needed}</span>
            </p>
          </div>

          {result.message && (
            <p className="text-sm font-bold text-sage-ink">{result.message}</p>
          )}

          {/* customer tapped redeem in the app, this should match their screen */}
          {card.pending_code && (
            <p className="rounded-xl bg-rose-soft px-4 py-3 text-sm text-rose-ink">
              Customer&apos;s redeem code:{" "}
              <span className="font-mono text-base font-bold">
                {card.pending_code}
              </span>
            </p>
          )}

          <div className="flex flex-wrap items-center gap-3">
            {/* stepper: 1 up to the shop's per-visit max */}
            <div className="flex items-center rounded-full border border-line">
              <button
                type="button"
                disabled={count <= 1}
                onClick={() => setCount(count - 1)}
                className="px-4 py-2 text-lg font-bold disabled:opacity-30"
              >
                −
              </button>
              <span className="w-8 text-center font-bold tabular-nums">
                {count}
              </span>
              <button
                type="button"
                disabled={count >= card.max_per_visit}
                onClick={() => setCount(count + 1)}
                className="px-4 py-2 text-lg font-bold disabled:opacity-30"
              >
                +
              </button>
            </div>
            <button
              disabled={pending}
              onClick={() => run(() => giveStamps(card.member_number, count))}
              className="rounded-full bg-ink px-5 py-2.5 font-bold text-white disabled:opacity-50"
            >
              Give {count} stamp{count === 1 ? "" : "s"}
            </button>
            {ready && (
              <button
                disabled={pending}
                onClick={() => run(() => redeem(card.member_number))}
                className="rounded-full bg-coral px-5 py-2.5 font-bold text-white disabled:opacity-50"
              >
                Redeem reward
              </button>
            )}
          </div>

          <button
            onClick={next}
            className="text-sm font-semibold text-muted hover:text-ink"
          >
            Next customer →
          </button>
        </div>
      )}
    </div>
  );
}
