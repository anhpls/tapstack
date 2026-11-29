import { Pause } from "lucide-react";
import { PauseToggle } from "@/components/settings/pause-toggle";

// shows on every business page while the card is paused, so nobody forgets
export function PausedBanner({ since, tz, canResume }: { since: string; tz: string; canResume: boolean }) {
  const when = new Date(since).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: tz });
  return (
    <div className="mb-5 flex max-w-[1600px] items-center gap-3 rounded-2xl bg-sand-soft px-4 py-3 text-sand-ink">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-[10px] bg-white/70">
        <Pause className="size-4" aria-hidden />
      </span>
      <p className="min-w-0 flex-1 text-sm">
        <b>Your card is paused</b> since {when}. Customers keep their stamps, but nobody can earn or redeem until you resume.
      </p>
      <PauseToggle paused canPause={canResume} />
    </div>
  );
}
