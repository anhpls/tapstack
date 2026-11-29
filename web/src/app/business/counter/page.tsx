import { Suspense } from "react";
import { getCurrentShop } from "@/lib/auth";
import { Counter } from "@/components/counter";
import { TransferVerify } from "@/components/transfer-verify";

export default function CounterPage() {
  return (
    <div className="mx-auto max-w-6xl">
      <Suspense
        fallback={
          <h1 className="text-3xl font-bold tracking-tight">Counter</h1>
        }
      >
        <Heading />
      </Suspense>
      {/* both read ?member= / ?transfer= from the url, so they need a suspense boundary */}
      <Suspense fallback={null}>
        <Counter />
      </Suspense>
      <h2 className="mt-12 text-xs font-bold uppercase tracking-wide text-muted">
        Verify paper card
      </h2>
      <Suspense fallback={null}>
        <TransferVerify />
      </Suspense>
    </div>
  );
}

// just the shop name, so cashiers know where they're stamping
async function Heading() {
  const shop = await getCurrentShop();
  return (
    <>
      <h1 className="text-3xl font-bold tracking-tight text-[#1E2B2A]">
        Counter
      </h1>
      <p className="mt-1 text-sm text-[#6E7772]">Stamping at {shop.name}</p>
    </>
  );
}
