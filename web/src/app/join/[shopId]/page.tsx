import { Suspense } from "react";
import Image from "next/image";
import { createClient } from "@/lib/supabase/server";
import { BirthdayForm } from "@/components/join/birthday-form";

// the qr poster at the counter points here. the proxy sends signed out people
// through login first and brings them back
export default function JoinPage({ params }: PageProps<"/join/[shopId]">) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F6F5F1] px-6">
      <div className="w-full max-w-sm rounded-2xl border border-[#E6E3DC] bg-white p-8 text-center">
        <Image src="/brand/tapstack-wordmark.svg" alt="Tapstack" width={120} height={32} className="mx-auto" />
        <Suspense fallback={<p className="mt-6 text-sm text-[#6E7772]">Adding your card…</p>}>
          <Join params={params} />
        </Suspense>
      </div>
    </main>
  );
}

async function Join({ params }: { params: PageProps<"/join/[shopId]">["params"] }) {
  const { shopId } = await params;
  const ok = /^[0-9a-f-]{36}$/i.test(shopId);
  const supabase = await createClient();
  const { error } = ok ? await supabase.rpc("join_shop", { p_shop_id: shopId, p_source: "qr" }) : { error: true };

  if (error) {
    return (
      <>
        <h1 className="mt-6 text-xl font-bold text-[#1E2B2A]">That code didn’t work</h1>
        <p className="mt-2 text-sm text-[#6E7772]">Ask the shop for a fresh one, or find them in the Tapstack app.</p>
      </>
    );
  }

  const [{ data: card }, { data: bday }] = await Promise.all([
    supabase.from("memberships").select("member_number, shops(name, color_hex)").eq("shop_id", shopId).maybeSingle(),
    // rls only shows your own row
    supabase.from("birthdays").select("month").maybeSingle(),
  ]);
  const shop = card?.shops;

  return (
    <>
      <div
        className="mx-auto mt-6 flex aspect-[1.6] w-full flex-col justify-between rounded-2xl p-5 text-left text-white"
        style={{ background: shop?.color_hex ?? "#1E2B2A" }}
      >
        <span className="text-lg font-bold">{shop?.name ?? "Your new card"}</span>
        <span className="font-mono text-sm opacity-80">{card?.member_number}</span>
      </div>
      <h1 className="mt-6 text-xl font-bold text-[#1E2B2A]">You’re in</h1>
      <p className="mt-2 text-sm text-[#6E7772]">
        Your card is waiting in the Tapstack app. Show it at the counter to collect stamps.
      </p>
      <BirthdayForm hasOne={!!bday} />
    </>
  );
}
