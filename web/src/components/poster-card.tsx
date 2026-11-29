import { Nfc } from "lucide-react";
import { isDark } from "@/lib/color";

// the counter poster. same component for the settings preview and the printed page
export function PosterCard({
  shopName,
  color,
  stamps,
  qr,
  print = false,
}: {
  shopName: string;
  color: string;
  stamps: number | null;
  qr: string;
  print?: boolean;
}) {
  const dark = isDark(color);
  const nth = stamps ? `${stamps}${ordinal(stamps)}` : null;
  return (
    <div
      className={`flex flex-col items-center text-center ${dark ? "text-white" : "text-ink"} ${
        print ? "h-full justify-between gap-6 rounded-none px-[0.75in] py-[0.75in]" : "gap-3.5 rounded-[18px] px-6 py-6"
      }`}
      style={{ background: color }}
    >
      <span className={`font-bold uppercase tracking-[0.12em] opacity-75 ${print ? "text-xl" : "text-[13px]"}`}>{shopName} rewards</span>
      <span className={`font-extrabold leading-[1.12] tracking-tight ${print ? "text-[54px]" : "text-[22px]"}`}>
        Tap or scan.
        <br />
        {nth ? `Your ${nth} visit is on us.` : "Collect stamps, get rewards."}
      </span>
      <div className={`rounded-xl bg-white ${print ? "p-7" : "p-2.5"}`}>
        <div className={`${print ? "size-[3.2in]" : "size-[132px]"} [&_svg]:size-full`} dangerouslySetInnerHTML={{ __html: qr }} />
      </div>
      <span className={`flex items-center gap-1.5 font-bold ${print ? "text-2xl" : "text-xs"}`}>
        <Nfc className={print ? "size-7" : "size-[15px]"} aria-hidden />
        Point your camera at the code
      </span>
      {print && <span className="text-base opacity-70">Free to join · Powered by Tapstack</span>}
    </div>
  );
}

function ordinal(n: number) {
  const s = n % 100;
  if (s >= 11 && s <= 13) return "th";
  return ({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] ?? "th";
}
