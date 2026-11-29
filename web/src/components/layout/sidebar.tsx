"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Tag,
  Stamp,
  Users,
  Settings,
  ScanLine,
  LogOut,
  ArrowLeftRight,
  TrendingUp,
  Moon,
} from "lucide-react";
import Image from "next/image";
import { AlphaBadge } from "@/components/layout/alpha-badge";
import type { StaffShop } from "@/lib/auth";
import { ShopSwitcher } from "@/components/layout/shop-switcher";
import { signOut } from "@/app/actions";

// nav bar
const nav = [
  { href: "/business", label: "Overview", icon: LayoutDashboard },
  { href: "/business/insights", label: "Insights", icon: TrendingUp },
  { href: "/business/night-shift", label: "Night Shift", icon: Moon },
  { href: "/business/counter", label: "Counter", icon: ScanLine },
  { href: "/business/customers", label: "Customers", icon: Users },
  { href: "/business/rewards", label: "Rewards", icon: Stamp },
  { href: "/business/deals", label: "Deals", icon: Tag },
  { href: "/business/settings", label: "Settings", icon: Settings },
];

export function Sidebar({
  shops,
  currentId,
  me,
}: {
  shops: StaffShop[];
  currentId: string;
  me: { name: string; role: string };
}) {
  const pathname = usePathname();
  const item =
    "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-[15px] font-semibold transition-colors";

  return (
    // sticky so the menu stays put while long pages scroll
    <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col gap-7 overflow-y-auto border-r border-line bg-white px-4.5 py-7 md:flex">
      <Link href="/business" className="flex flex-col gap-2 px-2">
        {/* wordmark is 361x100, so 44px tall = ~159 wide */}
        <Image
          src="/brand/tapstack-wordmark.svg"
          alt="Tapstack"
          width={159}
          height={44}
          priority
        />
        <AlphaBadge />
      </Link>

      <ShopSwitcher shops={shops} currentId={currentId} />

      <nav className="flex flex-col gap-1">
        {nav.map(({ href, label, icon: Icon }) => {
          // overview also covers its activity sub page, the rest light up on their sub pages
          const active =
            href === "/business"
              ? pathname === href || pathname.startsWith("/business/activity")
              : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`${item} ${active ? "bg-active text-ink" : "text-ink-soft hover:bg-hover"}`}
            >
              <Icon className="h-4.5 w-4.5" />
              {label}
            </Link>
          );
        })}
      </nav>

      {/* pinned to the bottom */}
      <div className="mt-auto flex flex-col gap-3">
        <Link href="/" className={`${item} text-ink-soft hover:bg-hover`}>
          <ArrowLeftRight className="h-4.5 w-4.5" />
          Switch to personal
        </Link>
        <div className="flex items-center gap-3 border-t border-line pl-2.5 pr-1.5 pt-3.5">
          <span
            aria-hidden
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-soft text-sm font-bold text-blue-ink"
          >
            {me.name.charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold">{me.name}</p>
            <p className="text-xs capitalize text-muted">{me.role}</p>
          </div>
          <form action={signOut}>
            <button
              aria-label="Sign out"
              className="flex h-11 w-11 items-center justify-center rounded-xl text-muted hover:bg-hover hover:text-ink"
            >
              <LogOut className="h-4.5 w-4.5" />
            </button>
          </form>
        </div>
      </div>
    </aside>
  );
}
