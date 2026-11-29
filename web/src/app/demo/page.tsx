"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { AlphaBadge } from "@/components/layout/alpha-badge";

// one link for recruiters: signs you in as a guest, builds your own demo café, drops you in
export default function DemoPage() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false); // dev mode runs effects twice

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const supabase = createClient();

    (async () => {
      const { data } = await supabase.auth.getSession();
      const user = data.session?.user;
      // a real account would get a demo shop stuck to it, so step out of it first
      if (user && !user.is_anonymous) await supabase.auth.signOut();
      if (!user || !user.is_anonymous) {
        const { error } = await supabase.auth.signInAnonymously();
        if (error) return setError("The demo is turned off right now. Try again later.");
      }
      setStep(1);
      const { error } = await supabase.rpc("create_demo_shop");
      if (error) return setError("Couldn’t set up the demo café. Refresh to try again.");
      setStep(2);
      router.replace("/business");
      router.refresh(); // server needs to see the new session
    })();
  }, [router]);

  const steps = ["Signing you in as a guest", "Filling a café with 3 months of visits", "Opening the dashboard"];
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F6F5F1] px-6">
      <div className="w-full max-w-sm rounded-2xl border border-[#E6E3DC] bg-white p-8">
        <AlphaBadge className="mb-3" />
        <h1 className="text-2xl font-bold text-[#1E2B2A]">Setting up your demo</h1>
        <p className="mt-1 text-sm text-[#6E7772]">A private café just for you, Juniper Coffee. Nothing here is real, and it clears after a day.</p>
        <ol className="mt-6 flex flex-col gap-3">
          {steps.map((s, i) => (
            <li key={s} className={`flex items-center gap-3 text-sm ${i <= step ? "text-[#1E2B2A]" : "text-[#A7ADA9]"}`}>
              <span className={`flex size-6 items-center justify-center rounded-full text-xs font-bold ${i < step ? "bg-[#3F6B52] text-white" : i === step ? "animate-pulse bg-[#ECEFEA]" : "bg-[#F1F0EC]"}`}>
                {i < step ? "✓" : i + 1}
              </span>
              {s}
            </li>
          ))}
        </ol>
        {error && <p className="mt-5 text-sm font-semibold text-[#9A4A38]">{error}</p>}
      </div>
    </main>
  );
}
