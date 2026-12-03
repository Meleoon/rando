import { useEffect, useState } from 'preact/hooks'
import { smoothAngle } from './logic.ts'

// Phone heading from the magnetometer (Android: 'deviceorientationabsolute', no permission, no accuracy value).
export type Compass = { on: boolean; heading?: number; msg?: string }

let state: Compass = { on: false }
const subs = new Set<(c: Compass) => void>()
let evName = '', got = false, tipTimer: number | undefined
const set = (p: Partial<Compass>) => { state = { ...state, ...p }; subs.forEach(f => f(state)) }

function onEvent(e: DeviceOrientationEvent) {
  if (e.alpha == null || !(e.absolute || e.type === 'deviceorientationabsolute')) return
  got = true
  const h = (360 - e.alpha + (screen.orientation?.angle ?? 0)) % 360 // + angle: heading of the top of the screen in landscape
  set({ heading: smoothAngle(state.heading, h), ...(state.msg?.startsWith('Aucune') && { msg: undefined }) })
}

export function startCompass() {
  if (state.on) return
  if (!window.DeviceOrientationEvent) return set({ msg: 'Pas de boussole sur cet appareil.' })
  evName = 'ondeviceorientationabsolute' in window ? 'deviceorientationabsolute' : 'deviceorientation'
  window.addEventListener(evName, onEvent as EventListener)
  got = false
  // Android gives no accuracy value: show the calibration tip for a few seconds each time.
  set({ on: true, msg: 'Si le cône semble faux : fais un 8 avec le téléphone, loin du métal et des aimants.' })
  localStorage.setItem('compass', 'on')
  clearTimeout(tipTimer)
  tipTimer = window.setTimeout(() => {
    if (state.on) set({ msg: got ? undefined : "Aucune donnée de boussole sur ce téléphone : la flèche suivra ta direction de marche." })
    tipTimer = window.setTimeout(() => { if (state.msg?.startsWith('Aucune')) set({ msg: undefined }) }, 8000)
  }, 6000)
}
export function stopCompass() {
  window.removeEventListener(evName, onEvent as EventListener)
  clearTimeout(tipTimer)
  set({ on: false, heading: undefined, msg: undefined }); localStorage.setItem('compass', 'off')
}
/** Restore the user's last choice. */
export const autoStartCompass = () => { if (localStorage.getItem('compass') === 'on') startCompass() }

export function onCompass(f: (c: Compass) => void) { subs.add(f); f(state); return () => { subs.delete(f) } }
/** Re-renders only when the heading moves by 3° or more (events arrive ~60 times per second). */
export function useCompass() {
  const [c, setC] = useState(state)
  useEffect(() => onCompass(n => setC(o => o.on === n.on && o.msg === n.msg && o.heading != null && n.heading != null
    && Math.abs(((n.heading - o.heading + 540) % 360) - 180) < 3 ? o : n)), [])
  return c
}
