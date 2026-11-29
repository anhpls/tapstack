"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

// re-fetches the page's server data every few seconds, swapped for realtime later
export function AutoRefresh({ seconds }: { seconds: number }) {
  const router = useRouter();
  useEffect(() => {
    const t = setInterval(() => router.refresh(), seconds * 1000);
    return () => clearInterval(t);
  }, [router, seconds]);
  return null;
}
