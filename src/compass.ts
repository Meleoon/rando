import { useEffect, useState } from 'preact/hooks'
import { smoothAngle } from './logic.ts'

// Phone heading from the magnetometer. iPhone: needs a permission asked from a button tap,
// gives webkitCompassHeading + accuracy. Android Chrome: 'deviceorientationabsolute', no permission, no accuracy.
export type Compass = { on: boolean; heading?: number; acc?: number; msg?: string }
type OrientEvent = DeviceOrientationEvent & { webkitCompassHeading?: number; webkitCompassAccuracy?: number }

let state: Compass = { on: false }
const subs = new Set<(c: Compass) => void>()
let evName = '', got = false
const set = (p: Partial<Compass>) => { state = { ...state, ...p }; subs.forEach(f => f(state)) }
export const needsPermission = () => typeof (window.DeviceOrientationEvent as any)?.requestPermission === 'function'

function onEvent(e: OrientEvent) {
  let h: number | undefined
  if (e.webkitCompassHeading != null) h = e.webkitCompassHeading
  else if ((e.absolute || e.type === 'deviceorientationabsolute') && e.alpha != null) h = 360 - e.alpha
  if (h == null) return
  got = true
  h = (h + (screen.orientation?.angle ?? 0)) % 360 // landscape: heading of the top of the screen
  const acc = e.webkitCompassAccuracy
  const bad = acc != null && (acc < 0 || acc > 25)
  set({ heading: smoothAngle(state.heading, h), acc: acc != null && acc >= 0 ? acc : undefined,
    msg: bad ? 'Boussole imprécise : fais un 8 avec le téléphone, loin du métal et des aimants.' : undefined })
}

/** Must be called from a tap (iPhone permission). */
export async function startCompass() {
  if (state.on) return
  if (!window.DeviceOrientationEvent) return set({ msg: 'Pas de boussole sur cet appareil.' })
  if (needsPermission()) {
    try {
      if (await (DeviceOrientationEvent as any).requestPermission() !== 'granted')
        return set({ msg: "Boussole refusée. Pour l'autoriser : ferme complètement l'app, rouvre-la et touche 🧭 (et vérifie « Mouvement et orientation » dans les réglages de Safari)." })
    } catch { return set({ msg: 'Touche 🧭 pour activer la boussole.' }) }
  }
  evName = 'ondeviceorientationabsolute' in window ? 'deviceorientationabsolute' : 'deviceorientation'
  window.addEventListener(evName, onEvent as EventListener)
  got = false
  set({ on: true, msg: undefined }); localStorage.setItem('compass', 'on')
  setTimeout(() => { if (state.on && !got) set({ msg: "Aucune donnée de boussole : ce téléphone ou ce navigateur n'en fournit pas. La flèche suivra ta direction de marche." }) }, 3000)
}
export function stopCompass() {
  window.removeEventListener(evName, onEvent as EventListener)
  set({ on: false, heading: undefined, acc: undefined, msg: undefined }); localStorage.setItem('compass', 'off')
}
/** Android needs no permission: restore the user's last choice without a tap. */
export const autoStartCompass = () => { if (localStorage.getItem('compass') === 'on' && !needsPermission()) startCompass() }

export function onCompass(f: (c: Compass) => void) { subs.add(f); f(state); return () => { subs.delete(f) } }
/** Re-renders only when the heading moves by 3° or more (events arrive ~60 times per second). */
export function useCompass() {
  const [c, setC] = useState(state)
  useEffect(() => onCompass(n => setC(o => o.on === n.on && o.msg === n.msg && o.heading != null && n.heading != null
    && Math.abs(((n.heading - o.heading + 540) % 360) - 180) < 3 ? o : n)), [])
  return c
}
