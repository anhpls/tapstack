import { Suspense } from "react";
import { getMe, getStaffShops } from "@/lib/auth";
import { getWallet } from "@/lib/data/wallet";
import { CustomerNav } from "@/components/wallet/customer-nav";
import { Wallet } from "@/components/wallet/wallet";

// the customer's home: every membership in one stack
export default function PersonalHome() {
  return (
    <main className="min-h-screen bg-white text-[#1D1D1F]">
      <Suspense fallback={<div className="h-14 border-b border-black/[0.06]" />}>
        <Home />
      </Suspense>
    </main>
  );
}

async function Home() {
  const [me, shops] = await Promise.all([getMe(), getStaffShops()]);
  const cards = await getWallet(me.id);
  // guests from the demo have no email. everyone else gets a name: their display name, or the start of their email
  const fromEmail = me.email ? me.email.split("@")[0].split(/[._-]/)[0] : "";
  const first = me.name?.trim().split(" ")[0] || (fromEmail ? fromEmail[0].toUpperCase() + fromEmail.slice(1) : null);
  return (
    <>
      <CustomerNav active="stack" name={me.name} email={me.email} isStaff={shops.length > 0} initial={(first || me.email || "Y")[0].toUpperCase()} />
      <Wallet cards={cards} name={first} greeting="Welcome back" />
    </>
  );
}
