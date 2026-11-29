"use client";

import { useState, useTransition } from "react";
import { X } from "lucide-react";
import { saveMemberProfile } from "@/app/business/customers/actions";

// tags + private staff notes for one customer
export function MemberProfileForm({ membershipId, tags: initialTags, note: initialNote }: { membershipId: string; tags: string[]; note: string }) {
  const [tags, setTags] = useState(initialTags);
  const [draft, setDraft] = useState("");
  const [note, setNote] = useState(initialNote);
  const [pending, startTransition] = useTransition();
  const [status, setStatus] = useState<string | null>(null);

  const save = (nextTags = tags, nextNote = note) =>
    startTransition(async () => {
      const err = await saveMemberProfile(membershipId, nextTags, nextNote);
      setStatus(err ?? "Saved");
    });

  const addTag = () => {
    const t = draft.trim();
    if (!t || tags.includes(t) || tags.length >= 10) return;
    const next = [...tags, t];
    setTags(next);
    setDraft("");
    save(next); // tags save right away
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <p className="text-xs font-bold">Tags</p>
        <div className="flex flex-wrap items-center gap-1.5">
          {tags.map((t) => (
            <span key={t} className="flex items-center gap-1 rounded-full bg-blue-soft py-1 pl-2.5 pr-1.5 text-xs font-bold text-blue-ink">
              {t}
              <button
                aria-label={`Remove ${t}`}
                onClick={() => {
                  const next = tags.filter((x) => x !== t);
                  setTags(next);
                  save(next);
                }}
                className="rounded-full p-0.5 hover:bg-white/60"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              addTag();
            }}
          >
            <label className="sr-only" htmlFor={`tag-${membershipId}`}>Add a tag</label>
            <input
              id={`tag-${membershipId}`}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              maxLength={24}
              placeholder="+ Add tag"
              className="w-28 rounded-full border border-dashed border-[#C9D6CF] bg-transparent px-2.5 py-1 text-xs font-bold outline-none placeholder:text-ink-soft focus:border-ink"
            />
          </form>
        </div>
      </div>

      <label className="flex flex-col gap-2">
        <span className="text-xs font-bold">
          Staff notes <span className="font-medium text-muted">· only your team sees these</span>
        </span>
        <textarea
          rows={2}
          value={note}
          maxLength={500}
          onChange={(e) => setNote(e.target.value)}
          onBlur={() => note !== initialNote && save(tags, note)} // saves when you click away
          placeholder="Large iced latte, oat milk…"
          className="resize-y rounded-xl border border-line px-3 py-2.5 text-[13px] outline-none focus:border-ink"
        />
      </label>
      <p className={`-mt-2 h-4 text-xs ${status && status !== "Saved" ? "text-rose-ink" : "text-muted"}`}>{pending ? "Saving…" : status}</p>
    </div>
  );
}
