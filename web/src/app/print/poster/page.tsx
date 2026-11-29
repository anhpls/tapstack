import { Suspense } from "react";
import { getCurrentShop } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { joinLink, qrSvg } from "@/lib/join-link";
import { PrintButton } from "@/components/print-button";
import { PosterCard } from "@/components/poster-card";

// a letter size poster for the counter. lives outside /business so there's no sidebar
export default function PosterPage() {
  return (
    <Suspense fallback={null}>
      <Poster />
    </Suspense>
  );
}

async function Poster() {
  const current = await getCurrentShop();
  const supabase = await createClient();
  const [{ data: shop }, { data: program }] = await Promise.all([
    supabase.from("shops").select("name, color_hex").eq("id", current.id).single(),
    supabase.from("stamp_programs").select("stamps_needed").eq("shop_id", current.id).maybeSingle(),
  ]);
  const qr = await qrSvg(await joinLink(current.id));

  return (
    <main className="flex min-h-screen flex-col items-center gap-6 bg-paper py-10 print:block print:min-h-0 print:bg-white print:p-0">
      {/* no browser margins, headers or footers, exactly one letter page */}
      <style>{`
        @page { size: letter; margin: 0; }
        @media print {
          html, body { margin: 0; padding: 0; height: 11in; overflow: hidden; }
          * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        }
      `}</style>
      <PrintButton />
      <p className="text-xs text-muted print:hidden">In the print window, set paper to Letter and scale to 100%.</p>
      <article className="h-[11in] w-[8.5in] overflow-hidden shadow-lg print:h-[10.95in] print:shadow-none">
        <PosterCard shopName={shop?.name ?? current.name} color={shop?.color_hex ?? "#E9C9B4"} stamps={program?.stamps_needed ?? null} qr={qr} print />
      </article>
    </main>
  );
}
