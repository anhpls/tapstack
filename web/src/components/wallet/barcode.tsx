import { code128 } from "@/lib/wallet/code128";

// a real code 128 barcode as svg, so the cashier can scan it off the screen
export function Barcode({ value, height = 72 }: { value: string; height?: number }) {
  const mods = code128(value);
  const total = mods.reduce((a, [w]) => a + w, 0) + 20; // 10 modules of quiet space each side
  // where each module starts, worked out before drawing
  const starts = mods.reduce<number[]>((acc, _m, i) => [...acc, i === 0 ? 10 : acc[i - 1] + mods[i - 1][0]], []);
  return (
    <svg viewBox={`0 0 ${total} ${height}`} className="h-auto w-full max-w-[420px]" role="img" aria-label={`Barcode ${value}`} shapeRendering="crispEdges">
      <rect width={total} height={height} fill="#fff" />
      {mods.map(([w, bar], i) => (bar ? <rect key={i} x={starts[i]} y={0} width={w} height={height} fill="#1D1D1F" /> : null))}
    </svg>
  );
}
