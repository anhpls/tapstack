"use client";

import { useState, useTransition, useEffect } from "react";
import {
  findTransfer,
  completeTransfer,
  type TransferResult,
} from "@/app/business/counter/actions";
import { useSearchParams } from "next/navigation";

export function TransferVerify() {
  const params = useSearchParams();
  const [code, setCode] = useState(params.get("transfer") ?? "");
  const [result, setResult] = useState<TransferResult>({});
  const [confirm, setConfirm] = useState(0);
  const [pending, startTransition] = useTransition();

  const find = () =>
    startTransition(async () => {
      const r = await findTransfer(code);
      setResult(r);
      setConfirm(r.claimed ?? 0); // start at what they claimed, staff can lower it
    });

  // opened from "Verify" on the overview? look the code up right away
  useEffect(() => {
    if (code.length === 4) find();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const done = () =>
    startTransition(async () => {
      const r = await completeTransfer(code, confirm);
      setResult(r);
      if (!r.error) setCode(""); // ready for the next one
    });

  const claimed = result.claimed;

  return (
    <div className="mt-4 max-w-xl space-y-4">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (code.length === 4) find();
        }}
        className="flex gap-2"
      >
        <input
          value={code}
          onChange={(e) =>
            setCode(e.target.value.replace(/\D/g, "").slice(0, 4))
          } // digits only, max 4
          inputMode="numeric"
          placeholder="4-digit code"
          className="flex-1 rounded-2xl border border-[#E6E3DC] bg-white px-4 py-3 font-mono text-lg tracking-widest"
        />
        <button
          disabled={pending || code.length < 4}
          className="rounded-2xl bg-[#1E2B2A] px-5 font-bold text-white disabled:opacity-50"
        >
          Find
        </button>
      </form>

      {result.error && (
        <p className="text-sm font-semibold text-[#9A4A38]">{result.error}</p>
      )}
      {result.message && (
        <p className="text-sm font-bold text-[#3F7A58]">{result.message}</p>
      )}

      {claimed !== undefined && (
        <div className="space-y-4 rounded-2xl border border-[#E6E3DC] bg-white p-6">
          <p className="text-sm">
            Customer claims <span className="font-bold">{claimed} stamps</span>.
            Check their paper card before confirming.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center rounded-full border border-[#E6E3DC]">
              <button
                type="button"
                disabled={confirm <= 0}
                onClick={() => setConfirm(confirm - 1)}
                className="px-4 py-2 text-lg font-bold disabled:opacity-30"
              >
                −
              </button>
              <span className="w-8 text-center font-bold tabular-nums">
                {confirm}
              </span>
              <button
                type="button"
                disabled={confirm >= (result.max ?? claimed)}
                onClick={() => setConfirm(confirm + 1)}
                className="px-4 py-2 text-lg font-bold disabled:opacity-30"
              >
                +
              </button>
            </div>
            <button
              disabled={pending}
              onClick={done}
              className="rounded-full bg-[#1E2B2A] px-5 py-2.5 font-bold text-white disabled:opacity-50"
            >
              Confirm {confirm} stamp{confirm === 1 ? "" : "s"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
