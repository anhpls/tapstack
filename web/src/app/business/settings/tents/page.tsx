import { Suspense } from "react";
import { getCurrentShop } from "@/lib/auth";
import { getPosterData } from "@/lib/data/poster-data";
import { posterFonts } from "@/lib/posters/poster-fonts";
import { backPresets } from "@/lib/posters/tent";
import { TentStudio } from "@/components/posters/tent-studio";

export default function TentsStudioPage() {
  return (
    <Suspense fallback={null}>
      <Studio />
    </Suspense>
  );
}

async function Studio() {
  const shop = await getCurrentShop();
  const { design, info, presets, tent, program } = await getPosterData(shop.id);
  return (
    <div className={`max-w-[1600px] ${posterFonts}`}>
      <TentStudio
        poster={design}
        initial={tent}
        info={info}
        program={program}
        presets={presets}
        backPresets={backPresets(info, program)}
        canEdit={shop.role !== "staff"}
      />
    </div>
  );
}
