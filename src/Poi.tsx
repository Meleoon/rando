import { useEffect, useState } from 'preact/hooks'
import { db, deletePoiType, download, uid } from './db.ts'
import { distance, fmtDist, OTHER_TYPE, parseWaypoints, planImport, safeColor, toGPX, type Hike, type Poi, type PoiType } from './logic.ts'
import { Icon, IconField, Px } from './IconPicker.tsx'
import { Sun, today } from './Sun.tsx'
import { shrink } from './ItemForm.tsx'
import { sfx } from './sfx.ts'
import { CapLine } from './Direction.tsx'
import { useCompass } from './compass.ts'

const FALLBACK: PoiType = { id: OTHER_TYPE, name: 'Autre', color: '#777777', icon: 'epingle' }
export const typeOf = (types: PoiType[], id: string) => types.find(t => t.id === id) ?? types.find(t => t.id === OTHER_TYPE) ?? FALLBACK
export const SWATCHES = ['#c62828', '#e65c00', '#b8860b', '#2e8b3a', '#1e6fd9', '#7b3fb0', '#d81b60', '#7a4a1e', '#4a6a8a', '#111111']

// Pictogram on a light tile framed by the type colour: the pictogram alone identifies the type.
export const PoiBadge = ({ type, size = 48 }: { type: PoiType; size?: number }) =>
  <span class="poi" style={{ '--c': safeColor(type.color), width: size + 'px', height: size + 'px' } as any}><Icon id={type.icon} /></span>

type Ctx = { types: PoiType[]; hikes: Hike[]; pos?: [number, number]; acc?: number }

export function PoiSheet({ poi, types, hikes, pos, acc, onClose, onMove, onCenter, onMeasure }: Ctx & { poi: Poi; onClose: () => void; onMove: () => void; onCenter: () => void; onMeasure: () => void }) {
  const compass = useCompass()
  const t = typeOf(types, poi.typeId)
  const up = (p: Partial<Poi>) => db.pois.update(poi.id, p)
  const [photoUrl, setPhotoUrl] = useState<string>()
  useEffect(() => {
    if (!poi.photo) return setPhotoUrl(undefined)
    const u = URL.createObjectURL(poi.photo); setPhotoUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [poi.photo])
  const remove = async () => { if (confirm(`Supprimer le point « ${poi.name || t.name} » ?`)) { await db.pois.delete(poi.id); onClose() } }

  return <div class="modal"><div class="panel">
    <div class="row">
      <PoiBadge type={t} />
      <label class="f grow">Nom<input defaultValue={poi.name} placeholder={t.name} onInput={e => up({ name: e.currentTarget.value })} /></label>
    </div>
    <p class="dist">{pos ? <>Depuis toi : <CapLine from={pos} to={[poi.lat, poi.lon]} acc={acc} heading={compass.heading} /></>
      : <span class="muted">Distance : en attente de ta position GPS…</span>}</p>
    <p style={{ margin: '4px 0' }}>{poi.lat.toFixed(5)}, {poi.lon.toFixed(5)}{poi.ele != null && ` · ${poi.ele} m`}</p>
    <Sun date={poi.date} lat={poi.lat} lon={poi.lon} />

    <div class="row" style={{ margin: '8px 0' }}>
      <button class="btn grow" onClick={onCenter}><Px id="cible" /> Centrer</button>
      <button class="btn grow" onClick={onMove}><Px id="deplacer" /> Déplacer</button>
      {pos && <button class="btn grow" onClick={() => up({ lat: pos[0], lon: pos[1] })}><Px id="position" /> À ma position</button>}
      <button class="btn grow" onClick={onMeasure}><Px id="regle" /> Vers un autre point</button>
    </div>

    <h3 style={{ margin: '8px 0 4px' }}>Type</h3>
    <div class="typegrid">{types.map(tt =>
      <button class={'typebtn' + (tt.id === t.id ? ' on' : '')} aria-pressed={tt.id === t.id}
        onClick={() => { up({ typeId: tt.id }); localStorage.setItem('poiType', tt.id) }}>
        <PoiBadge type={tt} size={44} /><span>{tt.name}</span></button>)}</div>

    <div class="row" style={{ marginTop: '8px' }}>
      <label class="f grow">Altitude (m)<input type="number" inputMode="numeric" defaultValue={poi.ele?.toString() ?? ''}
        onChange={e => { const v = e.currentTarget.value; up({ ele: v === '' ? undefined : Math.round(Number(v)) }) }} /></label>
      <label class="f grow">Date<input type="date" value={poi.date} onChange={e => up({ date: e.currentTarget.value || today() })} /></label>
    </div>
    <label class="f">Note<textarea style={{ minHeight: '90px' }} defaultValue={poi.note} onInput={e => up({ note: e.currentTarget.value })} /></label>
    <label class="f">Randonnée<select value={poi.hikeId ?? ''} onChange={e => up({ hikeId: e.currentTarget.value || undefined })}>
      <option value="">—</option>{hikes.map(h => <option value={h.id}>{h.name}</option>)}</select></label>
    <label class="f">Photo<input type="file" accept="image/*" onChange={async e => {
      const file = e.currentTarget.files?.[0]
      if (file) try { await up({ photo: await shrink(file) }) } catch (err) { alert(String(err)) }
    }} /></label>
    {photoUrl && <><img class="photo" src={photoUrl} alt="" /><button class="btn" onClick={() => up({ photo: undefined })}>Retirer la photo</button></>}

    <div class="row" style={{ marginTop: '10px' }}>
      <button class="btn grow" onClick={onClose}><Px id="valider" /> Fermer</button>
      <button class="btn danger" onClick={remove}>Supprimer</button>
    </div>
    <p class="muted">Modifications enregistrées automatiquement.</p>
  </div></div>
}

export function PoiList({ pois, types, hikes, pos, onOpen, onClose }: Ctx & { pois: Poi[]; onOpen: (p: Poi) => void; onClose: () => void }) {
  const [q, setQ] = useState('')
  const [typeId, setTypeId] = useState('')
  const [hikeId, setHikeId] = useState('')
  const [manage, setManage] = useState(false)
  if (manage) return <PoiTypes types={types} pois={pois} onClose={() => setManage(false)} />

  const dist = (p: Poi) => pos ? distance(pos, [p.lat, p.lon]) : 0
  const shown = pois
    .filter(p => (!typeId || typeOf(types, p.typeId).id === typeId) && (!hikeId || p.hikeId === hikeId)
      && (!q || `${p.name} ${p.note} ${typeOf(types, p.typeId).name}`.toLowerCase().includes(q.toLowerCase())))
    .sort((a, b) => pos ? dist(a) - dist(b) : b.date.localeCompare(a.date))

  const exportGpx = () => download(`points-${today()}.gpx`, toGPX(shown, types), 'application/gpx+xml')
  const importGpx = async (file?: File) => {
    if (!file) return
    const wps = parseWaypoints(await file.text())
    if (!wps.length) return alert('Aucun point (balise <wpt>) dans ce fichier GPX.')
    const r = planImport(wps, await db.pois.toArray(), await db.poiTypes.toArray(), uid, today())
    await db.transaction('rw', db.pois, db.poiTypes, async () => { await db.poiTypes.bulkAdd(r.newTypes); await db.pois.bulkAdd(r.pois) })
    sfx('ok'); alert(`${r.pois.length} point(s) importé(s)` + (r.skipped ? `, ${r.skipped} déjà présent(s)` : '') + (r.newTypes.length ? `, ${r.newTypes.length} type(s) créé(s) : ${r.newTypes.map(t => t.name).join(', ')}` : '') + '.')
  }

  return <div class="modal"><div class="panel">
    <div class="row"><h2 class="grow">Points ({shown.length})</h2><button class="btn" onClick={onClose}>Fermer</button></div>
    {pos && <p class="muted" style={{ margin: '0 0 4px' }}>Distances à vol d'oiseau depuis ta position.</p>}
    <input placeholder="Rechercher (nom, note, type)…" value={q} onInput={e => setQ(e.currentTarget.value)} />
    <div class="row" style={{ marginTop: '6px' }}>
      <select class="grow" style={{ width: 'auto' }} value={typeId} onChange={e => setTypeId(e.currentTarget.value)}>
        <option value="">Tous les types</option>{types.map(t => <option value={t.id}>{t.name}</option>)}</select>
      {hikes.length > 0 && <select class="grow" style={{ width: 'auto' }} value={hikeId} onChange={e => setHikeId(e.currentTarget.value)}>
        <option value="">Toutes les randos</option>{hikes.map(h => <option value={h.id}>{h.name}</option>)}</select>}
    </div>
    <div class="list" style={{ marginTop: '8px' }}>
      {shown.map(p => { const t = typeOf(types, p.typeId); return <button class="btn poirow" onClick={() => onOpen(p)}>
        <PoiBadge type={t} size={44} />
        <span class="grow"><b>{p.name || t.name}</b><br /><span class="muted">{t.name}{pos && ` · ${fmtDist(dist(p))}`}</span></span>
        <Px id="cible" />
      </button> })}
      {!shown.length && <p class="muted">{pois.length ? 'Aucun point ne correspond.' : 'Aucun point. Appui long sur la carte, ou « ＋ Point ici ».'}</p>}
    </div>
    <div class="row" style={{ marginTop: '8px' }}>
      <button class="btn grow" onClick={() => setManage(true)}><Px id="palette" /> Types</button>
      <button class="btn grow" disabled={!shown.length} onClick={exportGpx}><Px id="flecheBas" /> GPX</button>
      <label class="btn grow" style={{ textAlign: 'center' }}><Px id="flecheHaut" /> GPX<input type="file" accept=".gpx,application/gpx+xml,application/xml,text/xml" hidden onChange={e => importGpx(e.currentTarget.files?.[0])} /></label>
    </div>
    <p class="muted">L'export GPX contient les points affichés (filtres appliqués), sans les photos.</p>
  </div></div>
}

function PoiTypes({ types, pois, onClose }: { types: PoiType[]; pois: Poi[]; onClose: () => void }) {
  const up = (id: string, p: Partial<PoiType>) => db.poiTypes.update(id, p)
  const add = () => db.poiTypes.add({ id: uid(), name: 'Nouveau type', color: '#d81b60', icon: 'epingle' })
  const remove = (t: PoiType) => {
    const n = pois.filter(p => p.typeId === t.id).length
    if (confirm(`Supprimer le type « ${t.name} » ?` + (n ? ` Ses ${n} point(s) passeront en « Autre ».` : ''))) deletePoiType(t.id)
  }
  return <div class="modal"><div class="panel">
    <div class="row"><h2 class="grow">Types de points</h2><button class="btn" onClick={onClose}>← Points</button></div>
    {types.map(t => <div class="panel" key={t.id} style={{ margin: '8px 0' }}>
      <div class="row">
        <IconField value={t.icon} fallback="epingle" onPick={icon => icon && up(t.id, { icon })} />
        <label class="f grow">Nom<input defaultValue={t.name} onChange={e => up(t.id, { name: e.currentTarget.value.trim() || t.name })} /></label>
      </div>
      <div class="row" role="radiogroup" aria-label="Couleur">
        {SWATCHES.map(c => <button class={'swatch' + (c === t.color ? ' on' : '')} style={{ background: c }} aria-label={'Couleur ' + c} aria-checked={c === t.color} role="radio" onClick={() => up(t.id, { color: c })} />)}
        <input type="color" aria-label="Autre couleur" style={{ width: '52px', padding: '2px' }} value={safeColor(t.color)} onChange={e => up(t.id, { color: e.currentTarget.value })} />
      </div>
      <div class="row" style={{ marginTop: '6px' }}>
        <PoiBadge type={t} /><span class="grow muted">{pois.filter(p => p.typeId === t.id).length} point(s)</span>
        {t.id !== OTHER_TYPE && <button class="btn danger" onClick={() => remove(t)}>Supprimer</button>}
      </div>
    </div>)}
    <button class="btn" style={{ width: '100%' }} onClick={add}>＋ Nouveau type</button>
  </div></div>
}
