import { useState } from 'preact/hooks'
import { db, uid, useLive } from './db.ts'
import { kg, parseGPX, totals, type Hike } from './logic.ts'
import { Sun, today } from './Sun.tsx'
import { Notes } from './Notes.tsx'
import { Icon, IconField, Px } from './IconPicker.tsx'

export function Hikes({ showOnMap }: { showOnMap: (id: string) => void }) {
  const hikes = useLive(() => db.hikes.orderBy('date').reverse().toArray()) ?? []
  const [open, setOpen] = useState<string | null>(null)
  const hike = hikes.find(h => h.id === open)
  if (hike) return <HikeEdit hike={hike} onBack={() => setOpen(null)} showOnMap={showOnMap} />

  const create = async () => {
    const name = prompt('Nom de la randonnée')?.trim()
    if (!name) return
    const id = uid(); await db.hikes.add({ id, name, date: today() }); setOpen(id)
  }
  return <div class="panel">
    <div class="row"><h2 class="grow">Randonnées</h2><button class="btn" onClick={create}>+ Rando</button></div>
    <div class="list">{hikes.map(h => <button class="btn row" style={{ display: 'flex' }} onClick={() => setOpen(h.id)}><span style={{ width: '32px', height: '32px' }}><Icon id={h.icon ?? 'montagne'} /></span><b>{h.name}</b> <span class="muted">{new Date(h.date).toLocaleDateString('fr-FR')}</span></button>)}</div>
    {!hikes.length && <p class="muted">Une rando = une date, un lieu, un sac, des notes et une trace GPX facultative.</p>}
  </div>
}

function HikeEdit({ hike, onBack, showOnMap }: { hike: Hike; onBack: () => void; showOnMap: (id: string) => void }) {
  const packs = useLive(() => db.packs.toArray()) ?? []
  const items = useLive(() => db.items.toArray()) ?? []
  const pack = packs.find(p => p.id === hike.packId)
  const up = (p: Partial<Hike>) => db.hikes.update(hike.id, p)

  const importGpx = async (file?: File) => {
    if (!file) return
    const gpx = await file.text(), pts = parseGPX(gpx)
    if (!pts.length) return alert('Aucune trace dans ce fichier GPX. Pour importer des points, utilise Carte → Points → Importer GPX. Pour garder ce GPX comme tracé : Carte → Tracés → Importer GPX.')
    await up({ gpx, lat: pts[0][0], lon: pts[0][1] })
  }
  const here = () => navigator.geolocation.getCurrentPosition(
    p => up({ lat: p.coords.latitude, lon: p.coords.longitude }), e => alert('Position indisponible : ' + e.message), { enableHighAccuracy: true, timeout: 20000 })

  return <>
    <div class="panel">
      <div class="row"><button class="btn" onClick={onBack}>← Randos</button><span class="grow" />
        <button class="btn danger" onClick={async () => { if (confirm(`Supprimer « ${hike.name} » ?`)) { await db.hikes.delete(hike.id); onBack() } }}>Suppr.</button></div>
      <div class="row"><IconField value={hike.icon} fallback="montagne" onPick={icon => up({ icon })} />
        <label class="f grow">Nom<input defaultValue={hike.name} onChange={e => up({ name: e.currentTarget.value })} /></label></div>
      <label class="f">Date<input type="date" value={hike.date} onChange={e => up({ date: e.currentTarget.value })} /></label>
      <label class="f">Sac<select value={hike.packId ?? ''} onChange={e => up({ packId: e.currentTarget.value || undefined })}>
        <option value="">—</option>{packs.map(p => <option value={p.id}>{p.name}</option>)}</select></label>
      {pack && <p>Poids total du sac : <b>{kg(totals(pack, new Map(items.map(i => [i.id, i]))).total)}</b></p>}
      <label class="f">Trace GPX<input type="file" accept=".gpx,application/gpx+xml,application/xml,text/xml" onChange={e => importGpx(e.currentTarget.files?.[0])} /></label>
      {hike.gpx && <p class="muted">Trace chargée ({parseGPX(hike.gpx).length} points).</p>}
      {hike.lat != null && hike.lon != null
        ? <Sun date={hike.date} lat={hike.lat} lon={hike.lon} />
        : <p class="muted">Ajoute une trace GPX ou ta position pour avoir les heures de soleil.</p>}
      <div class="row" style={{ marginTop: '8px' }}>
        <button class="btn" onClick={here}><Px id="position" /> Lieu = ma position</button>
        <button class="btn" onClick={() => showOnMap(hike.id)}>Voir sur la carte</button>
      </div>
    </div>
    <Notes hikeId={hike.id} />
  </>
}
