"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { giveStamps, redeem } from "@/app/business/counter/actions";
import { adjustStamps } from "@/app/business/customers/actions";

// quick counter actions right from a customer's profile
export function MemberActions({ member, ready, canFix }: { member: string; ready: boolean; canFix: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [msg, setMsg] = useState<{ text: string; bad?: boolean } | null>(null);
  const [fixing, setFixing] = useState(false);

  // run it, show what happened, then pull fresh numbers into the panel
  const run = (fn: () => Promise<{ text: string; bad?: boolean }>) =>
    startTransition(async () => {
      setMsg(await fn());
      router.refresh();
    });

  const btn = "flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-bold disabled:opacity-50";

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        {[1, 2].map((n) => (
          <button
            key={n}
            disabled={pending}
            onClick={() =>
              run(async () => {
                const r = await giveStamps(member, n);
                return r.error ? { text: r.error, bad: true } : { text: r.message ?? "Stamped" };
              })
            }
            className={`${btn} bg-ink text-white`}
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={2.5} />
            {n} stamp{n === 1 ? "" : "s"}
          </button>
        ))}
        {ready && (
          <button
            disabled={pending}
            onClick={() =>
              run(async () => {
                const r = await redeem(member);
                return r.error ? { text: r.error, bad: true } : { text: r.message ?? "Redeemed" };
              })
            }
            className={`${btn} bg-coral text-white`}
          >
            Redeem reward
          </button>
        )}
        {canFix && (
          <button disabled={pending} onClick={() => setFixing(!fixing)} className={`${btn} border border-[#D5D9D2] hover:border-ink`}>
            Fix stamps
          </button>
        )}
      </div>

      {/* corrections are logged separately, so they never count as visits */}
      {fixing && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl bg-paper px-3 py-2.5 text-[13px]">
          <span className="font-semibold text-ink-soft">Wrong count?</span>
          {[-1, 1].map((c) => (
            <button
              key={c}
              disabled={pending}
              onClick={() =>
                run(async () => {
                  const err = await adjustStamps(member, c);
                  return err ? { text: err, bad: true } : { text: c > 0 ? "Added 1 stamp" : "Removed 1 stamp" };
                })
              }
              className="h-8 rounded-full border border-line bg-white px-3 font-bold hover:border-ink"
            >
              {c > 0 ? "+1" : "−1"}
            </button>
          ))}
        </div>
      )}

      {msg && <p className={`text-[13px] font-semibold ${msg.bad ? "text-rose-ink" : "text-sage-ink"}`}>{msg.text}</p>}
    </div>
  );
}
