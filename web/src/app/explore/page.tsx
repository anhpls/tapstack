import { Suspense } from "react";
import { getMe, getStaffShops } from "@/lib/auth";
import { getExplore } from "@/lib/data/explore";
import { CustomerNav } from "@/components/wallet/customer-nav";
import { Explore } from "@/components/wallet/explore";

// the hub of businesses: tapstack shops to join, other programs to add
export default function ExplorePage() {
  return (
    <main className="min-h-screen bg-white text-[#1D1D1F]">
      <Suspense fallback={<div className="h-14 border-b border-black/[0.06]" />}>
        <ExploreInner />
      </Suspense>
    </main>
  );
}

async function ExploreInner() {
  const [me, staff] = await Promise.all([getMe(), getStaffShops()]);
  const { shops, programNames } = await getExplore(me.id);
  const first = me.name?.trim() || me.email || "Y";
  return (
    <>
      <CustomerNav active="explore" name={me.name} email={me.email} isStaff={staff.length > 0} initial={(first[0] ?? "Y").toUpperCase()} />
      <Explore shops={shops} programNames={programNames} />
    </>
  );
}
