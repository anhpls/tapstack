import { Suspense } from "react";
import { getCurrentShop } from "@/lib/auth";
import { Counter } from "@/components/counter/counter";
import { TransferVerify } from "@/components/counter/transfer-verify";

export default function CounterPage({ searchParams }: PageProps<"/business/counter">) {
  return (
    <div className="flex max-w-[1600px] flex-col gap-6">
      <Suspense fallback={<p className="text-[13px] font-semibold text-muted">Counter</p>}>
        <Heading />
      </Suspense>
      {/* both read ?member= / ?transfer= from the url, so they need a suspense boundary */}
      <Suspense fallback={null}>
        <Counter />
      </Suspense>
      <Suspense fallback={null}>
        <Verify searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Heading() {
  const shop = await getCurrentShop();
  return <p className="text-[13px] font-semibold text-muted">Counter · {shop.name}</p>;
}

// paper cards: tucked away, opens by itself when someone picks a transfer from "waiting"
async function Verify({ searchParams }: { searchParams: PageProps<"/business/counter">["searchParams"] }) {
  const sp = await searchParams;
  return (
    <details id="verify" open={typeof sp.transfer === "string"} className="mx-auto w-full max-w-[560px] rounded-2xl border border-dashed border-[#C9D6CF] px-5 py-4 [&_summary]:list-none">
      <summary className="cursor-pointer text-sm font-bold text-ink-soft">Verify a paper card</summary>
      <div className="pt-2">
        <TransferVerify />
      </div>
    </details>
  );
}
