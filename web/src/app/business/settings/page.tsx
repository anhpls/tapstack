import { Suspense } from "react";
import Link from "next/link";
import { getCurrentShop, getMe, type StaffShop } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ShopForm } from "@/components/settings/shop-form";
import { Team } from "@/components/settings/team";
import { NameForm } from "@/components/settings/name-form";
import { CopyLink } from "@/components/settings/copy-link";
import { PosterArt } from "@/components/posters/poster-art";
import { getPosterData } from "@/lib/data/poster-data";
import { posterFonts } from "@/lib/posters/poster-fonts";
import { STYLES, sizeOf } from "@/lib/posters/poster";
import { PauseToggle } from "@/components/settings/pause-toggle";
import { Store, Palette, Users, QrCode, Plug, TriangleAlert, UserRound, Printer, Tent, Nfc, type LucideIcon } from "lucide-react";

const SECTIONS = [
  { key: "kit", label: "Counter kit", icon: QrCode },
  { key: "shop", label: "Shop profile", icon: Store },
  { key: "brand", label: "Card and brand", icon: Palette },
  { key: "team", label: "Team", icon: Users },
  { key: "you", label: "You", icon: UserRound },
  { key: "int", label: "Integrations", icon: Plug },
  { key: "danger", label: "Danger zone", icon: TriangleAlert },
] as const;
type Section = (typeof SECTIONS)[number]["key"];

export default function SettingsPage({ searchParams }: PageProps<"/business/settings">) {
  return (
    <Suspense fallback={null}>
      <Settings searchParams={searchParams} />
    </Suspense>
  );
}

async function Settings({ searchParams }: { searchParams: PageProps<"/business/settings">["searchParams"] }) {
  const sp = await searchParams;
  const asked = typeof sp.section === "string" ? sp.section : "kit";
  const section: Section = SECTIONS.some((s) => s.key === asked) ? (asked as Section) : "kit";
  const current = await getCurrentShop();
  const canManage = current.role !== "staff";

  return (
    <div className="flex max-w-[1600px] flex-col gap-5">
      <header>
        <p className="text-[13px] font-semibold text-muted">
          {current.name} · you’re the {current.role}
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight">Settings</h1>
      </header>
      <div className="grid items-start gap-5 md:grid-cols-[220px_1fr]">
        <nav aria-label="Settings sections" className="flex flex-col gap-0.5 md:sticky md:top-6">
          {SECTIONS.map((s) => {
            const Icon = s.icon;
            const on = section === s.key;
            return (
              <Link
                key={s.key}
                href={`/business/settings?section=${s.key}`}
                scroll={false}
                aria-current={on ? "page" : undefined}
                className={`flex items-center gap-2.5 rounded-[10px] px-3 py-2.5 text-sm font-semibold ${on ? "bg-active" : "hover:bg-hover"} ${s.key === "danger" ? "text-rose-ink" : "text-ink"}`}
              >
                <Icon className="size-4" strokeWidth={2} aria-hidden />
                {s.label}
              </Link>
            );
          })}
        </nav>
        <section className={`rounded-2xl border bg-white px-[22px] py-5 ${section === "danger" ? "border-[#F5E1DA]" : "border-line"}`}>
          {section === "kit" && <Kit shopId={current.id} />}
          {(section === "shop" || section === "brand") && <ShopPart shopId={current.id} canEdit={canManage} part={section} />}
          {section === "team" && <TeamPart shopId={current.id} role={current.role} />}
          {section === "you" && <YouPart />}
          {section === "int" && <Connections />}
          {section === "danger" && <Danger paused={!!current.pausedAt} isOwner={current.role === "owner"} />}
        </section>
      </div>
    </div>
  );
}

function Title({ children, sub }: { children: React.ReactNode; sub: string }) {
  return (
    <div className="mb-5">
      <h2 className="text-[17px] font-bold">{children}</h2>
      <p className="mt-0.5 text-sm text-muted">{sub}</p>
    </div>
  );
}

async function Kit({ shopId }: { shopId: string }) {
  const { design, info, joinUrl: url } = await getPosterData(shopId);
  const { baseW, baseH } = sizeOf(design);
  const fit = Math.min(300 / baseW, 400 / baseH);
  const items: { title: string; sub: string; icon: LucideIcon; href?: string; action: string }[] = [
    { title: "Poster studio", sub: "9 styles, any size, any color, or upload your own art", icon: Printer, href: "/business/settings/poster", action: "Design poster" },
    { title: "Table tents", sub: "Folded cards for tables, 4 per page. Their own words and colors.", icon: Tent, href: "/business/settings/tents", action: "Design tents" },
    { title: "NFC tap sticker", sub: "Pre-linked to your shop. Customers tap their phone to join.", icon: Nfc, action: "Coming soon" },
  ];
  return (
    <div className="flex flex-wrap gap-6">
      <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-3.5">
        <Title sub="Everything customers need to join you in one scan. Put it by the register.">Counter kit</Title>
        {items.map((k) => {
          const Icon = k.icon;
          return (
            <div key={k.title} className="flex items-center gap-3 rounded-xl bg-paper px-3.5 py-3">
              <span className="flex size-[34px] shrink-0 items-center justify-center rounded-[10px] bg-white">
                <Icon className="size-[17px]" aria-hidden />
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="text-sm font-bold">{k.title}</span>
                <span className="text-xs text-muted">{k.sub}</span>
              </span>
              {k.href ? (
                <Link href={k.href} target={k.href.startsWith("/print") ? "_blank" : undefined} className="whitespace-nowrap rounded-full border border-[#D5D9D2] bg-white px-3 py-[7px] text-xs font-bold hover:border-ink">
                  {k.action}
                </Link>
              ) : (
                <span className="whitespace-nowrap rounded-full bg-sand-soft px-3 py-[7px] text-xs font-bold text-sand-ink">{k.action}</span>
              )}
            </div>
          );
        })}
        <div className="flex flex-col gap-1.5 rounded-xl border border-line px-3.5 py-3">
          <span className="text-xs font-bold text-muted">Your join link</span>
          <CopyLink url={url} />
          <span className="text-[11px] text-muted">Put it in your Instagram bio or Google listing. Joins from it and the poster show up as “Scanned QR” in Customers.</span>
        </div>
      </div>
      <div className="flex flex-[0_1_300px] flex-col gap-2">
        <span className="text-xs font-bold uppercase tracking-[0.8px] text-muted">Your poster · {STYLES.find((x) => x.key === design.style)?.name}</span>
        <Link href="/business/settings/poster" className={`flex justify-center rounded-[18px] bg-[#ECEAE3] p-4 transition hover:bg-[#E4E1D8] ${posterFonts}`}>
          <div style={{ zoom: fit }} className="shadow-[0_10px_24px_rgba(30,43,42,.16)]">
            <PosterArt design={design} info={info} />
          </div>
        </Link>
        <div className="flex gap-2">
          <Link href="/business/settings/poster" className="flex-1 rounded-full border border-[#D5D9D2] py-2 text-center text-xs font-bold hover:border-ink">Edit</Link>
          <Link href="/print/poster" className="flex-1 rounded-full bg-ink py-2 text-center text-xs font-bold text-white">Print</Link>
        </div>
        <span className="text-center text-[11px] text-muted">This code is real. Scan it with your phone to try joining.</span>
      </div>
    </div>
  );
}

async function ShopPart({ shopId, canEdit, part }: { shopId: string; canEdit: boolean; part: "shop" | "brand" }) {
  const supabase = await createClient();
  const [{ data: shop }, { data: program }, { data: levels }] = await Promise.all([
    supabase.from("shops").select("name, category, color_hex, address, hours, timezone").eq("id", shopId).single(),
    supabase.from("stamp_programs").select("reward, stamps_needed, earn_type").eq("shop_id", shopId).maybeSingle(),
    supabase.from("reward_levels").select("points, name").eq("shop_id", shopId).order("points"),
  ]);
  if (!shop) return null;
  return (
    <>
      {part === "shop" ? (
        <Title sub="How your shop shows up to customers, and which clock the dashboard uses.">Shop profile</Title>
      ) : (
        <Title sub="This is what your card looks like in customers’ stacks.">Card and brand</Title>
      )}
      {/* key so switching tabs resets the form state */}
      <ShopForm key={part} shop={shop} canEdit={canEdit} part={part} reward={program?.reward ?? undefined} stamps={program?.stamps_needed ?? undefined} points={program?.earn_type === "spend"} levels={levels ?? []} />
    </>
  );
}

async function TeamPart({ shopId, role }: { shopId: string; role: StaffShop["role"] }) {
  if (role === "staff")
    return (
      <>
        <Title sub="Who can use this dashboard.">Team</Title>
        <p className="text-sm text-muted">Ask an owner to manage the team.</p>
      </>
    );
  const supabase = await createClient();
  const [team, invites] = await Promise.all([
    supabase.rpc("shop_team", { p_shop_id: shopId }),
    supabase.from("shop_invites").select("id, email, role").eq("shop_id", shopId).order("created_at"),
  ]);
  return (
    <>
      <Title sub="Owners run everything. Managers edit rewards and deals. Staff just give stamps.">Team</Title>
      <Team members={team.data ?? []} invites={invites.data ?? []} myRole={role} />
    </>
  );
}

async function YouPart() {
  const me = await getMe();
  return (
    <>
      <Title sub="Shown on the sidebar and to your team.">You</Title>
      <NameForm name={me.name} />
    </>
  );
}

function Connections() {
  const apps = [
    { mark: "Sq", name: "Square Loyalty", sub: "Show your Square points on customers’ cards. Earning stays at your Square register.", tint: "bg-ink text-white" },
    { mark: "T", name: "Toast", sub: "Tapstack as your Toast loyalty provider. We’re applying to the partner program.", tint: "bg-rose-soft text-rose-ink" },
    { mark: "Cl", name: "Clover", sub: "Tell us you use it and we’ll prioritize it.", tint: "bg-sage-soft text-sage-ink" },
  ];
  return (
    <>
      <Title sub="Already have a loyalty program? Keep it. Tapstack shows it and fills it. Your data stays yours.">Integrations</Title>
      {apps.map((a) => (
        <div key={a.name} className="flex items-center gap-3.5 border-t border-line-soft py-3.5">
          <span className={`flex size-10 shrink-0 items-center justify-center rounded-xl text-[15px] font-extrabold ${a.tint}`}>{a.mark}</span>
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="text-sm font-bold">{a.name}</span>
            <span className="text-xs text-muted">{a.sub}</span>
          </span>
          <span className="whitespace-nowrap rounded-full bg-[#F1F4F1] px-3.5 py-2 text-xs font-bold text-ink-soft">Coming soon</span>
        </div>
      ))}
    </>
  );
}

function Danger({ paused, isOwner }: { paused: boolean; isOwner: boolean }) {
  return (
    <>
      <h2 className="mb-3 text-base font-bold text-rose-ink">Danger zone</h2>
      <div className="flex flex-col">
        <Row title="Export customers" sub="A spreadsheet of every member, their visits, stamps, tags and notes.">
          <a href="/business/customers/export" className="rounded-full border border-[#D5D9D2] px-4 py-2 text-sm font-bold hover:border-ink">
            Download CSV
          </a>
        </Row>
        <Row
          title={paused ? "The card is paused" : "Pause the card"}
          sub="Customers keep their stamps, but nobody can earn or redeem until you resume. Staff can still fix mistakes."
        >
          <PauseToggle paused={paused} canPause={isOwner} />
        </Row>
        <Row title="Close this shop" sub="Removes the shop from Tapstack. Customers are told and get 30 days to use their rewards.">
          <span className="rounded-full bg-rose-soft px-3.5 py-2 text-xs font-bold text-rose-ink opacity-60">Coming soon</span>
        </Row>
      </div>
    </>
  );
}

function Row({ title, sub, children }: { title: string; sub: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-4 border-t border-line-soft py-3">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold">{title}</p>
        <p className="text-xs text-muted">{sub}</p>
      </div>
      {children}
    </div>
  );
}
