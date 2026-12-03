import { useState } from 'preact/hooks'
import { db, download, uid } from './db.ts'
import { fmtDist, fmtDur, parseTracks, pathLength, safeColor, trackStats, tracksToGPX, type Hike, type Track, type TrackStats } from './logic.ts'
import { Px } from './IconPicker.tsx'
import { SWATCHES } from './Poi.tsx'
import { clearTrail, keepTrail, setTrail, trailCfg, useTracking } from './tracking.ts'
import { today } from './Sun.tsx'
import { sfx } from './sfx.ts'

export const statsOf = (t: Track) => t.stats ?? trackStats(t.segs)
export const Stats = ({ s }: { s: TrackStats }) => <span>
  <b>{fmtDist(s.dist)}</b>{s.time > 0 && <> · {fmtDur(s.time)}</>} · D+ <b>{s.up} m</b> · D− <b>{s.down} m</b>
  {s.time > 0 && <> · {s.speed.toFixed(1).replace('.', ',')} km/h</>}</span>

const gpxName = (t: { name: string }) => t.name.replace(/[\\/:*?"<>|]+/g, '-').slice(0, 60) + '.gpx'

export function TrackList({ tracks, hikes, hikeId, onClose, onCenter }: { tracks: Track[]; hikes: Hike[]; hikeId?: string; onClose: () => void; onCenter: (t: Track) => void }) {
  const { trail, rec } = useTracking()
  const [cfg, setCfg] = useState(trailCfg())
  const [edit, setEdit] = useState<string | null>(null)
  const upd = (on: boolean, km: number) => { setTrail(on, km); setCfg({ on, km }) }
  const shown = tracks.filter(t => t.visible && t.id !== rec?.id)

  const importGpx = async (file?: File) => {
    if (!file) return
    const found = parseTracks(await file.text())
    if (!found.length) return alert('Aucun tracé (balise <trk> ou <rte>) dans ce fichier GPX. Pour des points, utilise la liste des Points.')
    const base = file.name.replace(/\.gpx$/i, '')
    await db.tracks.bulkAdd(found.map((f, i): Track => ({
      id: uid(), name: f.name || (found.length > 1 ? `${base} ${i + 1}` : base), color: SWATCHES[i % SWATCHES.length],
      date: f.segs[0][0][3] ? new Date(f.segs[0][0][3]).toLocaleDateString('sv') : today(), hikeId, visible: true, status: 'done',
      stats: trackStats(f.segs), segs: f.segs,
    })))
    sfx('ok'); alert(`${found.length} tracé(s) importé(s).`)
  }

  return <div class="modal"><div class="panel">
    <div class="row"><h2 class="grow">Tracés</h2><button class="btn" onClick={onClose}>Fermer</button></div>

    <div class="panel" style={{ margin: '8px 0' }}>
      <h3 style={{ margin: '0 0 4px' }}><Px id="retour" /> Trace récente</h3>
      <p class="muted" style={{ margin: '0 0 6px' }}>Les derniers km réellement marchés (pointillé bleu) pour revenir sur tes pas. Gardée 48 h sur le téléphone.</p>
      <div class="row">
        <button class={'btn' + (cfg.on ? ' on' : '')} aria-pressed={cfg.on} onClick={() => upd(!cfg.on, cfg.km)}>
          <Px id={cfg.on ? 'valider' : 'interdit'} /> {cfg.on ? 'Suivi activé' : 'Suivi coupé'}</button>
        <label class="f grow">Longueur (km)<input type="number" inputMode="decimal" min="0.5" max="20" step="0.5" value={cfg.km}
          onChange={e => upd(cfg.on, Math.min(20, Math.max(0.5, Number(e.currentTarget.value.replace(',', '.')) || 2)))} /></label>
      </div>
      {cfg.on && <p style={{ margin: '6px 0' }}>{fmtDist(pathLength(trail))} sur {String(cfg.km).replace('.', ',')} km</p>}
      <div class="row">
        <button class="btn grow" disabled={trail.length < 2} onClick={async () => { const t = await keepTrail(hikeId); if (t) alert(`Enregistrée dans les tracés : « ${t.name} ».`) }}>
          <Px id="disquette" /> Garder comme tracé</button>
        <button class="btn danger" disabled={!trail.length} onClick={() => confirm('Effacer la trace récente ?') && clearTrail()}>Effacer</button>
      </div>
    </div>

    <div class="list">{tracks.map(t => {
      const live = t.id === rec?.id, s = live && rec ? trackStats(rec.segs) : statsOf(t)
      return <div class="panel trackrow" key={t.id} style={{ '--c': safeColor(t.color) } as any}>
        <div class="row">
          <button class={'btn big' + (t.visible ? ' on' : '')} aria-pressed={t.visible} aria-label={t.visible ? 'Masquer sur la carte' : 'Afficher sur la carte'}
            onClick={() => db.tracks.update(t.id, { visible: !t.visible })}><Px id={t.visible ? 'oeil' : 'interdit'} /></button>
          <span class="grow"><b>{t.name}</b>{live && <> · <Px id="rec" /> en cours</>}<br />
            <span class="muted">{new Date(t.date).toLocaleDateString('fr-FR')}{t.hikeId && ` · ${hikes.find(h => h.id === t.hikeId)?.name ?? ''}`}</span><br />
            <Stats s={s} /></span>
        </div>
        <div class="row" style={{ marginTop: '6px' }}>
          <button class="btn grow" onClick={() => onCenter(t)}><Px id="cible" /> Voir</button>
          {!live && <button class="btn grow" onClick={() => setEdit(edit === t.id ? null : t.id)}><Px id="palette" /> Modifier</button>}
          <button class="btn grow" onClick={() => download(gpxName(t), tracksToGPX([t]), 'application/gpx+xml')}><Px id="flecheBas" /> GPX</button>
        </div>
        {edit === t.id && !live && <div style={{ marginTop: '6px' }}>
          <label class="f">Nom<input defaultValue={t.name} onChange={e => db.tracks.update(t.id, { name: e.currentTarget.value.trim() || t.name })} /></label>
          <div class="row" role="radiogroup" aria-label="Couleur">
            {SWATCHES.map(c => <button class={'swatch' + (c === t.color ? ' on' : '')} style={{ background: c }} role="radio" aria-checked={c === t.color} aria-label={'Couleur ' + c}
              onClick={() => db.tracks.update(t.id, { color: c })} />)}
          </div>
          <label class="f">Randonnée<select value={t.hikeId ?? ''} onChange={e => db.tracks.update(t.id, { hikeId: e.currentTarget.value || undefined })}>
            <option value="">—</option>{hikes.map(h => <option value={h.id}>{h.name}</option>)}</select></label>
          <button class="btn danger" style={{ marginTop: '6px' }} onClick={() => confirm(`Supprimer le tracé « ${t.name} » ?`) && db.tracks.delete(t.id)}>Supprimer</button>
        </div>}
      </div>
    })}</div>
    {!tracks.length && <p class="muted">Aucun tracé. Touche le bouton rouge d'enregistrement sur la carte, ou importe un GPX.</p>}

    <div class="row" style={{ marginTop: '8px' }}>
      <button class="btn grow" disabled={!shown.length} onClick={() => download(`traces-${today()}.gpx`, tracksToGPX(shown), 'application/gpx+xml')}><Px id="flecheBas" /> GPX des tracés affichés</button>
      <label class="btn grow" style={{ textAlign: 'center' }}><Px id="flecheHaut" /> Importer GPX<input type="file" accept=".gpx,application/gpx+xml,application/xml,text/xml" hidden onChange={e => importGpx(e.currentTarget.files?.[0])} /></label>
    </div>
  </div></div>
}
