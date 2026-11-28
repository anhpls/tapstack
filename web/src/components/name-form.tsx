"use client";

import { useActionState } from "react";
import { saveName, type TeamState } from "@/app/business/settings/actions";

export function NameForm({ name }: { name: string | null }) {
  const [state, action, pending] = useActionState<TeamState, FormData>(
    saveName,
    {},
  );

  return (
    <form
      action={action}
      className="mt-4 flex max-w-md flex-wrap items-center gap-2"
    >
      <input
        name="display_name"
        defaultValue={name ?? ""}
        placeholder="What should your team call you?"
        maxLength={40}
        required
        className="min-w-64 flex-1 rounded-xl border border-[#E6E3DC] bg-white px-3 py-2 text-sm"
      />
      <button
        disabled={pending}
        className="rounded-full bg-[#1E2B2A] px-5 py-2 text-sm font-bold text-white disabled:opacity-50"
      >
        {pending ? "Saving…" : "Save"}
      </button>
      {state.saved && <span className="text-sm text-[#3F7A58]">Saved</span>}
      {state.error && (
        <span className="text-sm text-[#9A4A38]">{state.error}</span>
      )}
    </form>
  );
}
