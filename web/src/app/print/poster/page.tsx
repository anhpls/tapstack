import { Suspense } from "react";
import Link from "next/link";
import { getCurrentShop } from "@/lib/auth";
import { getPosterData } from "@/lib/data/poster-data";
import { posterFonts } from "@/lib/posters/poster-fonts";
import { SIZES, sizeOf, type SizeKey } from "@/lib/posters/poster";
import { PrintButton } from "@/components/layout/print-button";
import { PosterArt } from "@/components/posters/poster-art";

// the saved poster at real size. ?size= prints the same design at another size
export default function PosterPage({
  searchParams,
}: PageProps<"/print/poster">) {
  return (
    <Suspense fallback={null}>
      <Poster searchParams={searchParams} />
    </Suspense>
  );
}

async function Poster({
  searchParams,
}: {
  searchParams: PageProps<"/print/poster">["searchParams"];
}) {
  const sp = await searchParams;
  const current = await getCurrentShop();
  const { design: saved, info } = await getPosterData(current.id);
  const override =
    typeof sp.size === "string" &&
    SIZES.some((s) => s.key === sp.size && s.key !== "custom")
      ? (sp.size as SizeKey)
      : null;
  const design = override ? { ...saved, size: override } : saved;
  const { w, h, baseW, label } = sizeOf(design);
  // css px are 96 per inch, the art is drawn at baseW wide
  const zoom = (w * 96) / baseW;

  return (
    <main
      className={`flex min-h-screen flex-col items-center gap-4 bg-paper py-10 print:block print:min-h-0 print:bg-white print:p-0 ${posterFonts}`}
    >
      <style>{`
        @page { size: ${w}in ${h}in; margin: 0; }
        @media print {
          html, body { margin: 0; padding: 0; width: ${w}in; height: ${h}in; overflow: hidden; }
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
        <Link
          href="/business/settings/poster"
          className="rounded-full px-3 py-2 text-sm font-semibold text-muted hover:bg-hover hover:text-ink"
        >
          Edit in poster studio
        </Link>
        <PrintButton />
      </nav>
      <p className="max-w-md text-center text-xs text-muted print:hidden">
        {label}. In the print window pick this paper size and scale 100%, or
        choose “Save as PDF” to send it to a print shop.
      </p>
      {/* on screen it's shrunk to fit, on paper it's exact */}
      <div
        className="origin-top scale-[var(--fit)] print:scale-100"
        style={{ ["--fit" as string]: String(Math.min(1, 800 / (h * 96))) }}
      >
        <div style={{ zoom }} className="shadow-lg print:shadow-none">
          <PosterArt design={design} info={info} />
        </div>
      </div>
    </main>
  );
}
