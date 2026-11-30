"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

// the same email-code sign in as before, now in a card over the landing page
export function SignInDialog({ open, onClose, next }: { open: boolean; onClose: () => void; next: string }) {
  const supabase = createClient();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"email" | "code">("email");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const first = useRef<HTMLInputElement>(null);

  // esc closes, and focus jumps to the input when it opens
  useEffect(() => {
    if (!open) return;
    first.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose, step]);

  async function sendCode(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error } = await supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: true } });
    setBusy(false);
    if (error) return setError(error.message);
    setStep("code");
  }

  async function verifyCode(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error } = await supabase.auth.verifyOtp({ email, token: code, type: "email" });
    setBusy(false);
    if (error) return setError(error.message);
    await supabase.rpc("claim_invites"); // join any shops that invited this email
    router.replace(next);
    router.refresh(); // makes the server re-read the new session cookie
  }

  if (!open) return null;
  const field =
    "h-[52px] w-full rounded-[14px] border border-[#D2D2D7] px-4 text-base text-[#1D1D1F] outline-none focus:border-[#1D1D1F]";
  const dark = "h-[50px] w-full rounded-full bg-[#1D1D1F] font-semibold text-white hover:bg-black disabled:opacity-60";

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto px-4 pt-[14vh]">
      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className="fixed inset-0 cursor-default bg-[#F5F0EC]/55 backdrop-blur-xl backdrop-saturate-150"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="signin-title"
        className="ld-pop relative w-full max-w-[420px] rounded-[28px] bg-white px-9 pb-8 pt-10 text-center shadow-[0_40px_100px_-20px_rgba(50,30,20,0.3),0_0_0_1px_rgba(0,0,0,0.04)]"
      >
        <button
          type="button"
          aria-label="Close"
          onClick={onClose}
          className="absolute right-4 top-4 flex size-8 items-center justify-center rounded-full bg-[#F5F5F7] text-[#6E6E73] hover:bg-[#ECECEF]"
        >
          <X className="size-4" />
        </button>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/tapstack-wordmark.svg" alt="Tapstack" className="mx-auto mb-3 h-[30px]" />
        <h2 id="signin-title" className="font-display text-[26px] font-extrabold tracking-tight">
          Sign in to your shop
        </h2>

        {step === "email" ? (
          <form onSubmit={sendCode} className="mt-3 flex flex-col gap-3">
            <p className="text-[15px] text-[#6E6E73]">We’ll email you a one-time code.</p>
            <label htmlFor="email" className="sr-only">Email</label>
            <input
              ref={first}
              id="email"
              type="email"
              required
              autoComplete="email"
              placeholder="you@yourshop.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={field}
            />
            <button disabled={busy} className={dark}>{busy ? "Sending…" : "Continue"}</button>
          </form>
        ) : (
          <form onSubmit={verifyCode} className="mt-3 flex flex-col gap-3">
            <p className="text-[15px] text-[#6E6E73]">Enter the code we sent to {email}</p>
            <label htmlFor="code" className="sr-only">8-digit code</label>
            <input
              ref={first}
              id="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={8}
              required
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
              className={`${field} text-center font-mono text-xl tracking-[0.4em]`}
            />
            <button disabled={busy || code.length < 8} className={dark}>{busy ? "Checking…" : "Sign in"}</button>
            <button type="button" onClick={() => setStep("email")} className="text-sm font-semibold text-[#B5543C] hover:underline">
              Use a different email
            </button>
          </form>
        )}

        {error && <p className="mt-4 text-sm font-semibold text-[#9A4A38]">{error}</p>}

        <div className="my-4 flex items-center gap-3 text-xs text-[#86868B]">
          <span className="h-px flex-1 bg-[#E8E8ED]" />or<span className="h-px flex-1 bg-[#E8E8ED]" />
        </div>
        <a href="/demo" className="flex h-[50px] items-center justify-center rounded-full bg-[#F5EEE9] font-semibold text-[#1D1D1F] hover:bg-[#EFE4DC]">
          Try the shop demo instead
        </a>
      </div>
    </div>
  );
}
