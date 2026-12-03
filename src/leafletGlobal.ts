import L from 'leaflet'
// leaflet-rotate patches the global L: it must exist before that plugin is imported.
;(globalThis as any).L = L
export default L

declare module 'leaflet' {
  interface Map { getBearing(): number; setBearing(deg: number): this }
  interface MapOptions { rotate?: boolean; rotateControl?: boolean; touchRotate?: boolean; shiftKeyRotate?: boolean; pitchDrag?: boolean }
}
