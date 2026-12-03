import { bearing, distance, fmtCap, fmtDist } from './logic.ts'

// Pixel arrow pointing up, rotated by `deg`.
export const Arrow = ({ deg, size = 32 }: { deg: number; size?: number }) =>
  <svg class="arrow" viewBox="0 0 8 8" width={size} height={size} shape-rendering="crispEdges" aria-hidden="true" style={{ transform: `rotate(${deg}deg)` }}>
    <path d="M3 0h2v1h1v1h1v1h1v1H5v4H3V4H0V3h1V2h1V1h1z" fill="#ffeb6b" stroke="#1e1e1e" stroke-width=".5" />
  </svg>

/** "1,2 km à vol d'oiseau · cap 045° NE" + an arrow relative to the phone when the compass is on. */
export function CapLine({ from, to, acc, heading }: { from: [number, number]; to: [number, number]; acc?: number; heading?: number }) {
  const b = bearing(from, to)
  return <span class="capline">
    <b>{fmtDist(distance(from, to))}</b> à vol d'oiseau · cap <b>{fmtCap(b)}</b>
    {acc != null && <span class="muted"> (±{Math.round(acc)} m)</span>}
    {heading != null && <Arrow deg={b - heading} size={40} />}
  </span>
}
