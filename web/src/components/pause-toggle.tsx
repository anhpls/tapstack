"use client";

import { useState, useTransition } from "react";
import { setPaused } from "@/app/business/settings/actions";

// two step on purpose: first click asks, second click does it
export function PauseToggle({ paused, canPause }: { paused: boolean; canPause: boolean }) {
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  if (!canPause) return <span className="text-xs text-muted">Owners only</span>;

  const go = () =>
    start(async () => {
      setError(await setPaused(!paused));
      setAsking(false);
    });

  if (paused)
    return (
      <button disabled={pending} onClick={go} className="whitespace-nowrap rounded-full bg-ink px-3.5 py-2 text-xs font-bold text-white disabled:opacity-50">
        {pending ? "Resuming…" : "Resume"}
      </button>
    );

  return (
    <div className="flex items-center gap-2">
      {error && <span className="text-xs text-rose-ink">{error}</span>}
      {asking ? (
        <>
          <button onClick={() => setAsking(false)} className="text-xs font-bold text-muted hover:text-ink">
            Never mind
          </button>
          <button disabled={pending} onClick={go} className="whitespace-nowrap rounded-full bg-sand-soft px-3.5 py-2 text-xs font-bold text-sand-ink disabled:opacity-50">
            {pending ? "Pausing…" : "Yes, pause"}
          </button>
        </>
      ) : (
        <button onClick={() => setAsking(true)} className="whitespace-nowrap rounded-full border border-[#D5D9D2] px-3.5 py-2 text-xs font-bold hover:border-ink">
          Pause
        </button>
      )}
    </div>
  );
}
