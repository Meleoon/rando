import * as SunCalc from 'suncalc'
import { Px } from './IconPicker.tsx'

const hm = (ms: number) => isNaN(ms) ? '—' : new Date(ms).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
const dur = (ms: number) => `${Math.floor(ms / 3.6e6)} h ${String(Math.floor(ms / 6e4) % 60).padStart(2, '0')}`

// Computed locally (no network). `date` is YYYY-MM-DD; times shown in the phone's time zone.
export function Sun({ date, lat, lon }: { date: string; lat: number; lon: number }) {
  const t = SunCalc.getTimes(new Date(date + 'T12:00'), lat, lon)
  const rise = t.sunrise ? +t.sunrise : NaN, set = t.sunset ? +t.sunset : NaN // null/NaN on polar day or night
  const left = set - Math.max(Date.now(), rise)
  return <div>
    <Px id="soleil" /> Lever <b>{hm(rise)}</b> · Coucher <b>{hm(set)}</b>
    {!isNaN(set - rise) && <> · Jour {dur(set - rise)}</>}
    {date === today() && left > 0 && <div>Jour restant : <b>{dur(left)}</b></div>}
  </div>
}

export const today = () => new Date().toLocaleDateString('sv') // YYYY-MM-DD in local time
