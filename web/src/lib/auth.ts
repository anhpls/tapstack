import "server-only";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/database.types";
import { cookies } from "next/headers";
import { cache } from "react";

export type StaffShop = {
  id: string;
  name: string;
  role: Database["public"]["Enums"]["shop_role"]; // from db so stays in sync
  timezone: string; // the shop's own clock, like America/Los_Angeles
  pausedAt: string | null; // set while the owner has the card paused
  isDemo: boolean; // a sandbox shop full of sample data
};

// who's signed in, and which shops they work at
export const getStaffShops = cache(async (): Promise<StaffShop[]> => {
  await connection();
  const supabase = await createClient();

  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect("/login"); // backup in case proxy didn't catch it

  // rls only lets you read your own rows here, so this can't leak other people's shops
  const { data: rows, error } = await supabase
    .from("shop_members")
    .select("role, shops(id, name, timezone, paused_at, is_demo)")
    .eq("user_id", userId);

  if (error) throw error;

  return (rows ?? []).flatMap((r) =>
    r.shops
      ? [
          {
            id: r.shops.id,
            name: r.shops.name,
            timezone: r.shops.timezone,
            pausedAt: r.shops.paused_at,
            isDemo: r.shops.is_demo,
            role: r.role as StaffShop["role"],
          },
        ] // db check only allows these 3
      : [],
  );
});

// which shop the dashboard is showing right now
export async function getCurrentShop(): Promise<StaffShop> {
  const shops = await getStaffShops();
  if (shops.length === 0) redirect("/"); // not staff anywhere

  const saved = (await cookies()).get("ts_shop")?.value;

  // only trust the cookie if it's a shop you actually work at
  return shops.find((s) => s.id === saved) ?? shops[0];
}

// you: id, email, and your display name (null if you haven't set one)
export const getMe = cache(async () => {
  await connection();
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name")
    .eq("user_id", claims.sub)
    .maybeSingle(); // maybe = no row yet is fine

  return {
    id: claims.sub,
    email: claims.email ?? "",
    name: profile?.display_name ?? null,
  };
});
