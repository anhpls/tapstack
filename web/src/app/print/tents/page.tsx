import { Suspense } from "react";
import Link from "next/link";
import { getCurrentShop } from "@/lib/auth";
import { getPosterData } from "@/lib/data/poster-data";
import { posterFonts } from "@/lib/posters/poster-fonts";
import { tentHalf } from "@/lib/posters/tent";
import { TentHalf, RewardHalf } from "@/components/posters/tent-art";
import { PrintButton } from "@/components/layout/print-button";
import { Scissors } from "lucide-react";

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
  const { design, info, tent, program } = await getPosterData(current.id);
  const half = tentHalf(design, tent, info, program);

  return (
    <main className={`flex min-h-screen flex-col items-center gap-4 bg-paper py-10 print:block print:min-h-0 print:bg-white print:p-0 ${posterFonts}`}>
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
        <Link href="/business/settings/tents" className="rounded-full px-3 py-2 text-sm font-semibold text-muted hover:bg-hover hover:text-ink">Edit tents</Link>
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

