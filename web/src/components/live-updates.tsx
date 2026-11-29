"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

// tables that change what the overview shows
const TABLES = ["stamps", "redemptions", "memberships", "redemption_requests", "transfer_requests"];

// listens to the database and re-fetches the page's server data when something happens
export function LiveUpdates() {
  const router = useRouter();

  useEffect(() => {
    const supabase = createClient();
    let timer: ReturnType<typeof setTimeout> | undefined;

    // a 3 stamp visit = 3 events, so wait a beat and refresh once
    const refresh = () => {
      clearTimeout(timer);
      timer = setTimeout(() => router.refresh(), 400);
    };

    const channel = supabase.channel("overview-live");
    TABLES.forEach((table) =>
      channel.on("postgres_changes", { event: "*", schema: "public", table }, refresh),
    );
    channel.subscribe();

    // leaving the page: stop listening
    return () => {
      clearTimeout(timer);
      supabase.removeChannel(channel);
    };
  }, [router]);

  return null;
}
