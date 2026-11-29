import { Suspense } from "react";
import { getCurrentShop } from "@/lib/auth";
import { getPosterData } from "@/lib/data/poster-data";
import { posterFonts } from "@/lib/posters/poster-fonts";
import { PosterStudio } from "@/components/posters/poster-studio";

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
