import Link from "next/link";
import { FlaskConical } from "lucide-react";
import { signOut } from "@/app/actions";

// shows on every business page in a demo shop, so nobody mistakes it for real data
export function DemoBanner() {
  return (
    <div className="mb-5 flex max-w-[1600px] flex-wrap items-center gap-3 rounded-2xl bg-blue-soft px-4 py-3 text-blue-ink">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-[10px] bg-white/70">
        <FlaskConical className="size-4" aria-hidden />
      </span>
      <p className="min-w-0 flex-1 text-sm">
        <b>You’re in a demo café.</b> It’s sample data, only you can see it, and it clears after a day. Click anything.
        Your own card is in Customers, so you can stamp yourself at the{" "}
        <Link href="/business/counter" className="font-bold underline underline-offset-2">Counter</Link>.
      </p>
      <form action={signOut}>
        <button className="h-9 rounded-full bg-white px-4 text-xs font-bold text-ink hover:bg-white/80">Leave demo</button>
      </form>
    </div>
  );
}
