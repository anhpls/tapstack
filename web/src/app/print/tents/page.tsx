import { Suspense } from "react";
import Link from "next/link";
import { getCurrentShop } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { joinLink, qrSvg } from "@/lib/join-link";
import { isDark } from "@/lib/color";
import { PrintButton } from "@/components/print-button";
import { Gift, ScanLine, Stamp, Scissors } from "lucide-react";

// 4 table tents on one letter page. each tent is a 4.25 x 5.5 in piece:
// cut on the solid grey lines, fold between the green ticks, and it stands up on a table.
// the top half is upside down so both sides read the right way once folded
export default function TentsPage() {
  return (
    <Suspense fallback={null}>
      <Tents />
    </Suspense>
  );
}

async function Tents() {
  const current = await getCurrentShop();
  const supabase = await createClient();
  const [{ data: shop }, { data: program }] = await Promise.all([
    supabase
      .from("shops")
      .select("name, color_hex")
      .eq("id", current.id)
      .single(),
    supabase
      .from("stamp_programs")
      .select("stamps_needed, reward")
      .eq("shop_id", current.id)
      .maybeSingle(),
  ]);
  const qr = await qrSvg(await joinLink(current.id));
  const half = {
    name: shop?.name ?? current.name,
    color: shop?.color_hex ?? "#E9C9B4",
    stamps: program?.stamps_needed ?? null,
    reward: program?.reward ?? null,
    qr,
  };

  return (
    <main className="flex min-h-screen flex-col items-center gap-4 bg-paper py-10 print:block print:min-h-0 print:bg-white print:p-0">
      <style>{`
        @page { size: letter; margin: 0; }
        @media print {
          html, body { margin: 0; padding: 0; height: 11in; overflow: hidden; }
          * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        }
      `}</style>
      <nav aria-label="Back" className="flex items-center gap-2 print:hidden">
        <Link
          href="/business/settings?section=kit"
          className="rounded-full px-3 py-2 text-sm font-semibold text-muted hover:bg-hover hover:text-ink"
        >
          ← Back
        </Link>
        <PrintButton label="Print table tents" />
      </nav>
      <p className="max-w-md text-center text-xs text-muted print:hidden">
        Letter paper, scale 100%. Cardstock works best. Cut on the solid grey lines (see the scissors),
        fold between the green ticks on each side, stand it up.
      </p>
      {/* cut lines are solid grey with scissors. folds are just green ticks at the edges */}
      <article className="relative grid h-[11in] w-[8.5in] grid-cols-2 grid-rows-2 overflow-hidden bg-white shadow-lg print:h-[10.95in] print:shadow-none">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className={`flex flex-col border-solid border-[#9AA5A0] ${i % 2 === 0 ? "border-r" : ""} ${i < 2 ? "border-b" : ""}`}
          >
            {/* back side: the reward pitch, no qr */}
            <div className="flex-1 rotate-180">
              <RewardHalf {...half} />
            </div>
            {/* fold marks: two short ticks in the white margin only, so nothing shows on the crease */}
            <div className="relative h-0">
              <span className="absolute left-0 top-[-1px] h-0.5 w-[0.14in] bg-[#5E9C78]" />
              <span className="absolute right-0 top-[-1px] h-0.5 w-[0.14in] bg-[#5E9C78]" />
            </div>
            {/* front side: scan to join */}
            <div className="flex-1">
              <TentHalf {...half} />
            </div>
          </div>
        ))}
        <Scissors className="absolute left-1/2 top-1 size-3.5 -translate-x-1/2 rotate-90 bg-white text-[#6E7772]" aria-hidden />
        <Scissors className="absolute left-1 top-1/2 size-3.5 -translate-y-1/2 bg-white text-[#6E7772]" aria-hidden />
      </article>
    </main>
  );
}

function TentHalf({
  name,
  color,
  stamps,
  reward,
  qr,
}: {
  name: string;
  color: string;
  stamps: number | null;
  reward: string | null;
  qr: string;
}) {
  const dark = isDark(color);
  return (
    <div
      className={`m-[0.18in] flex h-[calc(100%-0.36in)] items-center gap-[0.2in] rounded-[14px] px-[0.25in] ${dark ? "text-white" : "text-ink"}`}
      style={{ background: color }}
    >
      <div className="flex min-w-0 flex-1 flex-col gap-[0.08in]">
        <span className="text-[9px] font-bold uppercase tracking-[0.14em] opacity-75">
          {name} rewards
        </span>
        <span className="text-[19px] font-extrabold leading-[1.1] tracking-tight">
          Scan to join.
          <br />
          {stamps
            ? `${stamps} stamps = ${reward ? reward.toLowerCase() : "a reward"}.`
            : "Collect stamps, get rewards."}
        </span>
        <span className="text-[9px] font-semibold opacity-70">
          Free · takes 10 seconds
        </span>
      </div>
      <div className="shrink-0 rounded-[10px] bg-white p-[0.07in]">
        <div
          className="size-[1.35in] [&_svg]:size-full"
          dangerouslySetInnerHTML={{ __html: qr }}
        />
      </div>
    </div>
  );
}

// the other side: what you get and how easy it is. sells it before they even pick up a phone
function RewardHalf({
  name,
  color,
  stamps,
  reward,
}: {
  name: string;
  color: string;
  stamps: number | null;
  reward: string | null;
  qr: string;
}) {
  const dark = isDark(color);
  const n = Math.min(stamps ?? 10, 12);
  const steps = [
    { icon: ScanLine, text: "Scan the code" },
    { icon: Stamp, text: "Get a stamp each visit" },
    {
      icon: Gift,
      text: reward ? `Enjoy your ${reward.toLowerCase()}` : "Enjoy your reward",
    },
  ];
  return (
    <div
      className="m-[0.18in] flex h-[calc(100%-0.36in)] flex-col justify-center gap-[0.12in] rounded-[14px] border-2 bg-white px-[0.25in] text-ink"
      style={{ borderColor: color }}
    >
      <span className="text-[9px] font-bold uppercase tracking-[0.14em] text-muted">
        {name}
      </span>
      <span className="text-[20px] font-extrabold leading-[1.1] tracking-tight">
        {stamps ? (
          <>
            Your {stamps}
            {ordinal(stamps)} visit is on us.
          </>
        ) : (
          "Rewards for regulars."
        )}
      </span>
      {/* a little stamp card with the last spot as the prize */}
      <div className="flex items-center gap-[4px]">
        {Array.from({ length: n }, (_, i) =>
          i === n - 1 ? (
            <span
              key={i}
              className={`flex size-[17px] items-center justify-center rounded-full ${dark ? "text-white" : "text-ink"}`}
              style={{ background: color }}
            >
              <Gift className="size-[10px]" strokeWidth={2.5} aria-hidden />
            </span>
          ) : (
            <span
              key={i}
              className="size-[17px] rounded-full"
              style={{
                background: i < 3 ? color : "transparent",
                border: `1.5px solid ${color}`,
              }}
            />
          ),
        )}
      </div>
      <div className="flex gap-[0.12in]">
        {steps.map((st, i) => {
          const Icon = st.icon;
          return (
            <span
              key={i}
              className="flex min-w-0 flex-1 flex-col gap-[3px] text-[8.5px] font-semibold leading-tight text-ink-soft"
            >
              <Icon className="size-[13px] text-ink" aria-hidden />
              {st.text}
            </span>
          );
        })}
      </div>
      <span className="text-[8.5px] font-semibold text-muted">
        Scan the code on the other side to start
      </span>
    </div>
  );
}

function ordinal(n: number) {
  const s = n % 100;
  if (s >= 11 && s <= 13) return "th";
  return (
    ({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] ?? "th"
  );
}
