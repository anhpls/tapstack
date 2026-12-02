import Link from "next/link";
import { AvatarMenu } from "@/components/wallet/avatar-menu";
import { AlphaBadge } from "@/components/layout/alpha-badge";

// top bar on the customer side: your stack and explore, plus business for staff
export function CustomerNav({ active, isStaff, initial, name, email }: { active: "stack" | "explore"; isStaff: boolean; initial: string; name: string | null; email: string }) {
  const tab = (href: string, label: string, on: boolean) => (
    <Link href={href} className={`text-[13px] ${on ? "font-bold text-[#1D1D1F]" : "text-[#515154] hover:text-[#1D1D1F]"}`}>
      {label}
    </Link>
  );
  return (
    <nav className="sticky top-0 z-40 border-b border-black/[0.06] bg-white/70 backdrop-blur-xl backdrop-saturate-150">
      <div className="mx-auto flex max-w-[1340px] items-center justify-between gap-4 px-5 py-3.5 md:px-12">
        <div className="flex items-center gap-6">
          <Link href="/" className="flex items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/tapstack-wordmark.svg" alt="Tapstack" className="h-11" />
            <AlphaBadge />
          </Link>
          {tab("/", "Your stack", active === "stack")}
          {tab("/explore", "Explore", active === "explore")}
        </div>
        <div className="flex items-center gap-4">
          {isStaff && (
            <Link href="/business" className="hidden text-[13px] font-semibold text-[#B5543C] hover:underline sm:block">
              Switch to business
            </Link>
          )}
          <AvatarMenu initial={initial} name={name} email={email} isStaff={isStaff} />
        </div>
      </div>
    </nav>
  );
}
