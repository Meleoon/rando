import { useEffect, useState } from 'preact/hooks'
import { db, uid } from './db.ts'
import { onGps, type Gps } from './gps.ts'
import { keepFix, simplify, trackStats, trimWalked, type Track, type TrackPt } from './logic.ts'
import { today } from './Sun.tsx'
import { sfx } from './sfx.ts'

// Recent trail (last N km walked) and track recording. Lives outside the map: it keeps going on every tab,
// as long as the app is open and the screen on (a web app gets no GPS in the background).
type State = { trail: TrackPt[]; rec?: Track; msg?: string }
const KEEP = 2 * 864e5 // the recent trail is forgotten after 48 h without new points
const hm = (t: number) => new Date(t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })

export const trailCfg = () => ({ on: localStorage.getItem('trailOn') !== 'off', km: Number(localStorage.getItem('trailKm')) || 2 })
let trail: TrackPt[] = (() => {
  try { const t: TrackPt[] = JSON.parse(localStorage.getItem('trail') ?? '[]'); return t.length && Date.now() - t[t.length - 1][3] < KEEP ? t : [] }
  catch { return [] }
})()
let state: State = { trail }
const subs = new Set<(s: State) => void>()
const set = (p: Partial<State>) => { state = { ...state, ...p }; subs.forEach(f => f(state)) }
const saveTrail = () => localStorage.setItem('trail', JSON.stringify(trail))

let lastFixT = 0, dirty = false
function onFix(g: Gps) {
  const f = g.fix
  if (!f) return
  const p: TrackPt = [f.lat, f.lon, f.alt ?? null, f.t]
  const { on, km } = trailCfg()
  if (on && keepFix(trail[trail.length - 1], p, f.acc)) { trail = trimWalked([...trail, p], km * 1000); saveTrail(); set({ trail }) }
  const r = state.rec
  if (r?.status !== 'rec' || p[3] <= lastFixT) return
  let seg = r.segs[r.segs.length - 1]
  // No fix for a minute while recording = the GPS was cut (screen off, app left): start a new segment, don't count the gap.
  if (lastFixT && p[3] - lastFixT > 60000 && seg.length) {
    seg = []; r.segs.push(seg); sfx('alert')
    set({ msg: `Enregistrement interrompu de ${hm(lastFixT)} à ${hm(p[3])} (écran éteint ou app quittée ?) : ce passage n'est pas compté.` })
  }
  lastFixT = p[3]
  if (keepFix(seg[seg.length - 1], p, f.acc)) { seg.push(p); dirty = true; set({ rec: { ...r } }) }
}

let gpsOff: (() => void) | undefined
function syncGps() {
  const need = trailCfg().on || state.rec?.status === 'rec'
  if (need && !gpsOff) gpsOff = onGps(onFix)
  else if (!need && gpsOff) { gpsOff(); gpsOff = undefined }
}

// Points are written to the phone every 10 s: a crash loses at most 10 s.
const flush = async () => { if (dirty && state.rec) { dirty = false; await db.tracks.put(state.rec) } }
setInterval(flush, 10000)

// Screen kept on while recording: the only way for a web app to keep the GPS running.
let lock: WakeLockSentinel | undefined
const wake = () => { if (!lock && document.visibilityState === 'visible') navigator.wakeLock?.request('screen').then(l => { lock = l; l.addEventListener('release', () => { lock = undefined }) }).catch(() => {}) }
const sleep = () => { lock?.release(); lock = undefined }
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') flush()
  else if (state.rec?.status === 'rec') wake()
})

export async function startRec(hikeId?: string) {
  if (state.rec) return
  const now = Date.now()
  const rec: Track = { id: uid(), name: `Tracé du ${new Date(now).toLocaleDateString('fr-FR')} ${hm(now)}`, color: '#d23a3a', date: today(), hikeId, visible: true, status: 'rec', segs: [[]] }
  await db.tracks.add(rec)
  lastFixT = 0; set({ rec, msg: undefined }); wake(); syncGps(); sfx('start')
}
export async function pauseRec() {
  const r = state.rec
  if (!r) return
  r.status = 'pause'; dirty = true; set({ rec: { ...r } }); await flush(); sleep(); syncGps()
}
export async function resumeRec() {
  const r = state.rec
  if (!r) return
  r.status = 'rec'; r.segs.push([]); lastFixT = 0; dirty = true; set({ rec: { ...r }, msg: undefined }); await flush(); wake(); syncGps()
}
/** Stats from the raw points, then simplified to keep the track small. Returns undefined if nothing was recorded. */
export async function stopRec() {
  const r = state.rec
  if (!r) return
  const segs = r.segs.filter(s => s.length > 1)
  set({ rec: undefined, msg: undefined }); dirty = false; sleep(); syncGps(); sfx('stop')
  if (!segs.length) { await db.tracks.delete(r.id); return }
  const done: Track = { ...r, status: 'done', stats: trackStats(segs), segs: segs.map(s => simplify(s)) }
  await db.tracks.put(done)
  return done
}

export function setTrail(on: boolean, km: number) {
  localStorage.setItem('trailOn', on ? 'on' : 'off'); localStorage.setItem('trailKm', String(km))
  trail = on ? trimWalked(trail, km * 1000) : []
  saveTrail(); set({ trail }); syncGps()
}
export function clearTrail() { trail = []; saveTrail(); set({ trail }) }
/** The recent trail becomes a saved track. */
export async function keepTrail(hikeId?: string) {
  if (trail.length < 2) return
  const t: Track = { id: uid(), name: `Trace récente du ${new Date().toLocaleDateString('fr-FR')} ${hm(Date.now())}`, color: '#1e6fd9', date: today(), hikeId,
    visible: true, status: 'done', stats: trackStats([trail]), segs: [simplify(trail)] }
  await db.tracks.add(t); sfx('ok')
  return t
}
export const dismissMsg = () => set({ msg: undefined })

// After a crash or a closed app: pick the unfinished recording up again.
db.tracks.where('status').anyOf('rec', 'pause').first().then(r => {
  if (r && !state.rec) {
    if (r.status === 'rec') { r.segs.push([]); set({ rec: r, msg: "Enregistrement repris après la fermeture de l'app : le passage manquant n'est pas compté." }); wake() }
    else set({ rec: r })
  }
  syncGps()
}).catch(() => syncGps())

export function useTracking() {
  const [s, setS] = useState(state)
  useEffect(() => { subs.add(setS); setS(state); return () => { subs.delete(setS) } }, [])
  return s
}
