import { useEffect, useState } from 'preact/hooks'
import { course } from './logic.ts'

// One GPS watch shared by the whole app (the map is unmounted when switching tabs).
export type Fix = { lat: number; lon: number; acc: number; alt?: number; t: number }
export type Gps = { fix?: Fix; error?: string; course?: number; battery?: number }

let state: Gps = {}
const subs = new Set<(g: Gps) => void>()
const recent: [number, number][] = [] // last precise fixes, for the walking direction
let watch: number | undefined, retry: number | undefined
const set = (p: Partial<Gps>) => { state = { ...state, ...p }; subs.forEach(f => f(state)) }

function start() {
  if (!('geolocation' in navigator)) return set({ error: 'Pas de GPS sur cet appareil.' })
  stop()
  watch = navigator.geolocation.watchPosition(p => {
    const c = p.coords
    const fix: Fix = { lat: c.latitude, lon: c.longitude, acc: c.accuracy, alt: c.altitude ?? undefined, t: p.timestamp }
    if (fix.acc <= 30) { recent.push([fix.lat, fix.lon]); if (recent.length > 30) recent.shift() }
    set({ fix, error: undefined, course: course(recent) })
  }, e => {
    if (e.code === e.PERMISSION_DENIED) return set({ error: 'GPS refusé : autorise la position pour ce site dans les réglages du navigateur, puis recharge.' })
    set({ error: e.code === e.TIMEOUT ? 'Signal GPS faible, recherche…' : 'Position indisponible (localisation coupée ?)' })
    retry = window.setTimeout(start, 5000) // Chrome does not always retry by itself after an error
  }, { enableHighAccuracy: true, maximumAge: 5000, timeout: 30000 })
}
function stop() {
  if (watch != null) navigator.geolocation.clearWatch(watch)
  clearTimeout(retry); watch = undefined
}

// Coming back from a locked screen / another app: restart the watch, browsers may have dropped it.
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && subs.size) start() })

// Battery level: only Chrome/Android exposes it (not iPhone).
;(navigator as any).getBattery?.().then((b: any) => {
  const up = () => set({ battery: b.charging ? undefined : b.level })
  up(); b.addEventListener('levelchange', up); b.addEventListener('chargingchange', up)
}).catch(() => {})

/** Subscribe to the shared GPS; it runs while at least one subscriber exists. */
export function onGps(f: (g: Gps) => void) {
  subs.add(f); f(state)
  if (subs.size === 1) start()
  return () => { subs.delete(f); if (!subs.size) stop() }
}
export function useGps() {
  const [g, setG] = useState(state)
  useEffect(() => onGps(setG), [])
  return g
}
