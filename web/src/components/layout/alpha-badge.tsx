// small "alpha" tag under the logo while tapstack is still being built
export function AlphaBadge({ className = "" }: { className?: string }) {
  return (
    <span
      title="Tapstack is still in development. Things may change."
      className={`inline-flex w-fit items-center gap-1.5 rounded-full border border-line bg-paper px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.14em] text-muted ${className}`}
    >
      <span className="size-1.5 rounded-full bg-coral" aria-hidden />
      Alpha
    </span>
  );
}
