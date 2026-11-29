import Link from "next/link";
import { FlaskConical } from "lucide-react";
import { signOut } from "@/app/actions";
import { createClient } from "@/lib/supabase/server";

// shows on every business page in a demo shop, so nobody mistakes it for real data
export async function DemoBanner({ shopId, userId }: { shopId: string; userId: string }) {
  // your own card in this demo, so you can find it at the counter
  const supabase = await createClient();
  const { data: mine } = await supabase
    .from("memberships")
    .select("member_number")
    .eq("shop_id", shopId)
    .eq("user_id", userId)
    .maybeSingle();
  const num = mine?.member_number;
  return (
    <div className="mb-5 flex max-w-[1600px] flex-wrap items-center gap-3 rounded-2xl bg-blue-soft px-4 py-3 text-blue-ink">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-[10px] bg-white/70">
        <FlaskConical className="size-4" aria-hidden />
      </span>
      <p className="min-w-0 flex-1 text-sm">
        <b>You’re in a demo café.</b> It’s sample data, only you can see it, and it clears after a day. Click anything.
        {num && (
          <>
            {" "}Your own card is{" "}
            <Link href={`/business/customers?member=${num}`} className="font-mono font-bold underline underline-offset-2">{num}</Link>
            . Type <b className="font-mono">{num.slice(-4)}</b> at the{" "}
            <Link href="/business/counter" className="font-bold underline underline-offset-2">Counter</Link> to stamp it.
          </>
        )}
      </p>
      <form action={signOut}>
        <button className="h-9 rounded-full bg-white px-4 text-xs font-bold text-ink hover:bg-white/80">Leave demo</button>
      </form>
    </div>
  );
}
