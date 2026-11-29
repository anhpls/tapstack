"use client";

import { useState, useTransition } from "react";
import { MessageSquare } from "lucide-react";
import { askShop, type AskResult } from "@/app/business/ask/actions";

const SUGGESTIONS = ["Who's slipping away?", "Did my last deal work?", "Best time for a promo?"];

// plain english questions, answered from the shop's own numbers
export function AskShop() {
  const [q, setQ] = useState("");
  const [asked, setAsked] = useState("");
  const [result, setResult] = useState<AskResult | null>(null);
  const [pending, startTransition] = useTransition();

  const ask = (question: string) => {
    if (!question.trim() || pending) return;
    setAsked(question);
    startTransition(async () => setResult(await askShop(question)));
  };

  return (
    <section aria-label="Ask about your shop" className="flex flex-col gap-4 rounded-[18px] bg-deep px-6 py-5 text-white">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          ask(q);
        }}
        className="flex h-14 items-center gap-3 rounded-[14px] bg-[#3B4D49] pl-5 pr-2"
      >
        <MessageSquare className="h-5 w-5 shrink-0 text-[#C9D6CF]" />
        <label htmlFor="ask" className="sr-only">Ask about your shop</label>
        <input
          id="ask"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          maxLength={300}
          placeholder="Ask anything about your shop"
          className="min-w-0 flex-1 bg-transparent text-[17px] text-white outline-none placeholder:text-[#B7C3BE]"
        />
        <button disabled={pending || !q.trim()} className="h-10 rounded-[10px] bg-white px-4 text-sm font-bold text-ink disabled:opacity-40">
          Ask
        </button>
      </form>

      <div className="flex flex-wrap gap-2">
        {SUGGESTIONS.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => {
              setQ(s);
              ask(s);
            }}
            disabled={pending}
            className={`h-10 rounded-full border px-4 text-sm font-semibold transition-colors ${asked === s ? "border-white bg-white text-ink" : "border-[#5E726D] text-white hover:border-white"}`}
          >
            {s}
          </button>
        ))}
        <span className="ml-auto self-center text-xs font-semibold text-[#B7C3BE]">Answers from your own data</span>
      </div>

      {(pending || result) && (
        <div className="flex animate-rise flex-wrap items-center gap-5 rounded-[14px] bg-white px-5 py-4 text-ink">
          {pending ? (
            <p className="text-[15px] text-muted">Looking at your numbers…</p>
          ) : result?.error ? (
            <p className="text-[15px] font-semibold text-rose-ink">{result.error}</p>
          ) : (
            <>
              <div className="min-w-0 flex-[1_1_420px]">
                <p className="text-xs font-bold uppercase tracking-wider text-muted">{asked}</p>
                <p className="mt-1.5 text-[17px] font-semibold leading-relaxed">{result?.answer}</p>
              </div>
              {result?.stat && (
                <div className="flex-[0_1_220px] rounded-xl bg-paper px-4 py-3.5">
                  <p className="text-4xl font-extrabold tracking-tight tabular-nums">{result.stat}</p>
                  {result.statLabel && <p className="mt-1 text-[13px] text-ink-soft">{result.statLabel}</p>}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}
