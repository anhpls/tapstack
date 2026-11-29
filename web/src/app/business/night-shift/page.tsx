import { Suspense } from "react";
import { getCurrentShop } from "@/lib/auth";
import { getNightShift } from "@/lib/data/night-shift";
import { ShiftNotes } from "@/components/night-shift/shift-notes";
import { IdeaList } from "@/components/night-shift/idea-list";
import { NightSettingsForm } from "@/components/night-shift/night-settings";
import { nowMs } from "@/lib/utils/tz";

export default function NightShiftPage() {
  return (
    <Suspense fallback={null}>
      <NightShift />
    </Suspense>
  );
}

async function NightShift() {
  const shop = await getCurrentShop();
  const { settings, runs, ideas, proof } = await getNightShift(shop.id);
  const latest = runs[0];
  const now = nowMs();
  const canEdit = shop.role !== "staff";
  const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);
  const reachedRate = pct(proof.reachedBack, proof.reached);
  const heldRate = pct(proof.heldBack, proof.held);

  return (
    <div className="flex max-w-[1600px] flex-col gap-5">
      <header>
        <p className="text-[13px] font-semibold text-muted">Works while you sleep · reads your shop, plans tomorrow, checks what worked</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight">Night Shift</h1>
      </header>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_400px]">
        <div className="flex min-w-0 flex-col gap-4">
          {latest ? (
            <ShiftNotes run={latest} mode={settings.mode} enabled={settings.enabled} tz={shop.timezone} link={false} />
          ) : (
            <section className="flex flex-col gap-2 rounded-[22px] bg-[#141A19] px-6 py-6 text-[#F1ECE2]">
              <p className="text-base font-extrabold">No shift notes yet</p>
              <p className="text-sm text-[#B7C3BE]">Turn Night Shift on, or tap “Run it now” to see what it would do for your shop tonight.</p>
            </section>
          )}
          <IdeaList ideas={ideas.filter((i) => i.status === "pending" || now - new Date(i.decided_at ?? i.created_at).getTime() < 7 * 86400000)} canDecide={canEdit} />

          {/* the honest check */}
          <section aria-label="Did it actually work" className="flex flex-col gap-3 rounded-[20px] border border-line bg-white px-5 py-[18px]">
            <div>
              <h2 className="text-sm font-extrabold">Did it actually work?</h2>
              <p className="text-xs leading-relaxed text-muted">Every offer it sends holds back 1 in 10 people at random. Comparing who came back in each group within 2 weeks is the honest answer.</p>
            </div>
            {proof.reached + proof.held === 0 ? (
              <p className="rounded-xl bg-paper px-3.5 py-3 text-sm text-muted">Nothing to compare yet. This fills in about 2 weeks after its first offer goes out.</p>
            ) : (
              <>
                {[
                  { l: `Reached by Night Shift (${proof.reached} people)`, v: `${reachedRate}% came back`, w: reachedRate, c: "bg-sage-ink" },
                  { l: `Held back at random (${proof.held} people)`, v: `${heldRate}% came back`, w: heldRate, c: "bg-[#B7C3BE]" },
                ].map((r) => (
                  <div key={r.l} className="flex flex-col gap-1.5">
                    <div className="flex justify-between text-xs font-bold"><span>{r.l}</span><span>{r.v}</span></div>
                    <div className="h-3 overflow-hidden rounded-full bg-[#EEEDE8]"><span className={`block h-full rounded-full ${r.c}`} style={{ width: `${r.w}%` }} /></div>
                  </div>
                ))}
                <p className="rounded-xl bg-sage-soft px-3 py-2.5 text-[13px] font-bold text-sage-ink">
                  {proof.held < 5
                    ? "Still early: the held-back group is small, so don’t read too much into it yet."
                    : heldRate > 0
                      ? `People it reached came back ${(reachedRate / heldRate).toFixed(1)}x as often as the ones it held back.`
                      : `${reachedRate}% of people it reached came back, and none of the held-back group did.`}
                </p>
              </>
            )}
          </section>

          {runs.length > 1 && (
            <section aria-label="Past shifts" className="flex flex-col rounded-[20px] border border-line bg-white px-5 py-4">
              <h2 className="mb-1.5 text-sm font-extrabold">Past shifts</h2>
              {runs.slice(1).map((r) => (
                <details key={r.id} className="border-t border-line-soft py-2.5">
                  <summary className="cursor-pointer text-[13px] font-bold">{new Date(r.ran_at).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: shop.timezone })} <span className="font-normal text-muted">· {r.notes[0]?.title}</span></summary>
                  <ul className="mt-2 flex flex-col gap-1 pl-1 text-[13px]">
                    {r.notes.map((n, i) => <li key={i}><b>{n.title}</b> <span className="text-muted">{n.body}</span></li>)}
                  </ul>
                </details>
              ))}
            </section>
          )}
        </div>

        <div className="lg:sticky lg:top-4">
          <NightSettingsForm initial={settings} canEdit={canEdit} spentWeek={Number(latest?.stats?.spentWeek ?? 0)} />
        </div>
      </div>
    </div>
  );
}
