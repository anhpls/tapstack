import { Suspense } from "react";
import { getCurrentShop } from "@/lib/auth";
import { getPosterData } from "@/lib/poster-data";
import { posterFonts } from "@/lib/poster-fonts";
import { PosterStudio } from "@/components/poster-studio";

export default function PosterStudioPage() {
  return (
    <Suspense fallback={null}>
      <Studio />
    </Suspense>
  );
}

async function Studio() {
  const shop = await getCurrentShop();
  const { design, info, presets } = await getPosterData(shop.id);
  return (
    <div className={`max-w-[1600px] ${posterFonts}`}>
      <PosterStudio shopId={shop.id} initial={design} info={info} presets={presets} canEdit={shop.role !== "staff"} />
    </div>
  );
}
