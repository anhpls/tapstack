import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Sidebar } from "@/components/layout/sidebar";
import { BackToTop } from "@/components/layout/back-to-top";
import { PausedBanner } from "@/components/layout/paused-banner";
import { DemoBanner } from "@/components/layout/demo-banner";
import { getStaffShops, getCurrentShop, getMe } from "@/lib/auth";

export default function BusinessLayout({ children }: LayoutProps<"/business">) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F6F5F1]" />}>
      <StaffGate>{children}</StaffGate>
    </Suspense>
  );
}

async function StaffGate({ children }: { children: React.ReactNode }) {
  const shops = await getStaffShops();
  // not staff anywhere then back to personal mode
  if (shops.length === 0) redirect("/");

  const current = await getCurrentShop();
  const me = await getMe();

  return (
    <div className="flex min-h-screen bg-paper">
      <Sidebar
        shops={shops}
        currentId={current.id}
        me={{ name: me.name ?? (me.email || "Guest"), role: current.role }}
      />
      <main className="min-w-0 flex-1 px-8 pb-10 pt-7">
        {current.isDemo && <DemoBanner shopId={current.id} userId={me.id} />}
        {current.pausedAt && (
          <PausedBanner since={current.pausedAt} tz={current.timezone} canResume={current.role === "owner"} />
        )}
        {children}
      </main>
      <BackToTop />
    </div>
  );
}
