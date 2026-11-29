"use client";

import { useActionState, useState } from "react";
import { saveShop, type ShopState } from "@/app/business/settings/actions";
import { Upload } from "lucide-react";
import { TIMEZONES, TIMEZONE_LABELS } from "@/lib/tz";
import { isDark } from "@/lib/color";

type Shop = {
  name: string;
  category: string;
  color_hex: string;
  address: string | null;
  hours: string | null;
  timezone: string;
};

// a handful of starting colors so nobody has to fight the color picker
const SWATCHES = ["#E9C9B4", "#F3E9D8", "#C9D6CF", "#E3EAF0", "#7E97A8", "#2B3A37", "#9A4A38", "#5E7F6E"];


// one form, two cards: shop details on the left, card look on the right
export function ShopForm({
  shop,
  canEdit,
  part,
  reward = "Free drink",
  stamps = 10,
}: {
  shop: Shop;
  canEdit: boolean;
  part: "shop" | "brand";
  reward?: string;
  stamps?: number;
}) {
  const [state, action, pending] = useActionState<ShopState, FormData>(saveShop, {});
  const [color, setColor] = useState(shop.color_hex);
  const [name, setName] = useState(shop.name);

  const input =
    "mt-1.5 w-full rounded-xl border border-line px-3 py-2 text-sm outline-none focus:border-ink disabled:bg-paper";
  const label = "text-[13px] font-semibold text-ink-soft";

  // both parts post every field, the one you're not looking at goes along hidden
  const hidden = (n: string, v: string) => <input type="hidden" name={n} value={v} />;

  return (
    <form action={action} className="flex flex-col gap-5">
      <fieldset disabled={!canEdit || pending} className="contents">
        {part === "shop" ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block sm:col-span-2">
              <span className={label}>Shop name</span>
              <input name="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required className={input} />
            </label>
            <label className="block">
              <span className={label}>What kind of shop</span>
              <select name="category" defaultValue={shop.category} className={input}>
                <option value="cafe">Cafe</option>
                <option value="boba">Boba</option>
                <option value="restaurant">Restaurant</option>
                <option value="bakery">Bakery</option>
              </select>
            </label>
            <label className="block">
              <span className={label}>Time zone</span>
              <select name="timezone" defaultValue={shop.timezone} className={input}>
                {TIMEZONES.map((z) => (
                  <option key={z} value={z}>{TIMEZONE_LABELS[z]}</option>
                ))}
              </select>
              <span className="mt-1 block text-xs text-muted">Charts, deals and “today” all use this clock.</span>
            </label>
            <label className="block sm:col-span-2">
              <span className={label}>Address</span>
              <input name="address" defaultValue={shop.address ?? ""} maxLength={160} placeholder="123 Main St, Irvine, CA" className={input} />
            </label>
            <label className="block sm:col-span-2">
              <span className={label}>Hours</span>
              <input name="hours" defaultValue={shop.hours ?? ""} maxLength={200} placeholder="Mon–Fri 7am–6pm, Sat–Sun 8am–4pm" className={input} />
              <span className="mt-1 block text-xs text-muted">Customers see this on your card in the app.</span>
            </label>
            {hidden("color_hex", color)}
          </div>
        ) : (
          <div className="grid items-start gap-6 md:grid-cols-[1fr_280px]">
            <div className="flex flex-col gap-4">
              <div>
                <span className={label}>Card color</span>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {SWATCHES.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setColor(c)}
                      aria-label={`Use ${c}`}
                      className={`size-[34px] rounded-[10px] border-2 transition-transform hover:scale-110 ${color.toLowerCase() === c.toLowerCase() ? "border-ink" : "border-transparent"}`}
                      style={{ background: c }}
                    />
                  ))}
                  <label className="flex items-center gap-2 rounded-full border border-line py-1 pl-1 pr-3 text-xs font-bold">
                    <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="size-6 cursor-pointer rounded-full" />
                    {color.toUpperCase()}
                  </label>
                </div>
              </div>
              <div className="flex flex-col gap-2">
                <span className={label}>
                  Official card art <span className="font-medium text-muted">· coming soon</span>
                </span>
                <div className="flex flex-col items-center gap-1 rounded-[14px] border-[1.5px] border-dashed border-[#C9D6CF] p-5 text-center text-[13px] text-muted">
                  <Upload className="size-[22px] text-[#8FA89B]" aria-hidden />
                  <span className="font-bold text-ink">Upload your real card design</span>
                  <span>PNG from Canva or Figma, or a photo of your paper card. Every customer sees it.</span>
                </div>
              </div>
              {hidden("name", shop.name)}
              {hidden("category", shop.category)}
              {hidden("timezone", shop.timezone)}
              {hidden("address", shop.address ?? "")}
              {hidden("hours", shop.hours ?? "")}
              {hidden("color_hex", color)}
            </div>
            {/* how the card looks in someone's stack */}
            <div className="flex flex-col gap-2">
              <span className="text-xs font-bold uppercase tracking-[0.8px] text-muted">Preview</span>
              <div
                className={`flex min-h-[150px] flex-col justify-between gap-4 rounded-[18px] px-5 py-[18px] ${isDark(color) ? "text-white" : "text-ink"}`}
                style={{ background: color }}
              >
                <div className="flex justify-between text-base font-bold">
                  <span>{shop.name}</span>
                  <span>{Math.min(7, stamps - 1)}/{stamps}</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {Array.from({ length: stamps }, (_, i) => (
                    <span key={i} className={`size-[18px] rounded-full bg-current ${i < Math.min(7, stamps - 1) ? "" : "opacity-20"}`} />
                  ))}
                </div>
                <span className="text-xs font-semibold">{reward}</span>
              </div>
            </div>
          </div>
        )}
      </fieldset>

      {canEdit ? (
        <div className="flex items-center gap-3">
          <button disabled={pending} className="rounded-full bg-ink px-5 py-2 text-sm font-bold text-white disabled:opacity-50">
            {pending ? "Saving…" : "Save"}
          </button>
          {state.saved && <span className="text-sm text-sage-ink">Saved</span>}
          {state.error && <span className="text-sm text-rose-ink">{state.error}</span>}
        </div>
      ) : (
        <p className="text-sm text-muted">Only owners and managers can edit the shop.</p>
      )}
    </form>
  );
}
