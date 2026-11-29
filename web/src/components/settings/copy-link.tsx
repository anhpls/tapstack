"use client";

import { useState } from "react";

export function CopyLink({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex items-center gap-2 rounded-xl border border-line bg-paper py-1.5 pl-3 pr-1.5">
      <span className="min-w-0 flex-1 truncate font-mono text-xs text-ink-soft">{url}</span>
      <button
        type="button"
        onClick={() => {
          navigator.clipboard.writeText(url).then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          });
        }}
        className="rounded-lg bg-white px-3 py-1.5 text-xs font-bold shadow-sm"
      >
        {copied ? "Copied" : "Copy"}
      </button>
    </div>
  );
}
