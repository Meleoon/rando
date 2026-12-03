import { useEffect, useRef, useState } from 'preact/hooks'
import L from './leafletGlobal.ts'
import 'leaflet-rotate' // GPL-3.0: map rotation for Leaflet 1.9
import 'leaflet/dist/leaflet.css'
import { MarkerClusterGroup } from 'leaflet.markercluster'
import { db, deleteZone, uid, useLive } from './db.ts'
import { OTHER_TYPE, parseGPX, safeColor, sortTypes, tilesFor } from './logic.ts'
import { Sun, today } from './Sun.tsx'
import { iconSvg } from './icons.ts'
import { PoiList, PoiSheet, typeOf } from './Poi.tsx'
import { useGps, type Gps } from './gps.ts'
import { autoStartCompass, onCompass, startCompass, stopCompass, useCompass, type Compass } from './compass.ts'
import { CapLine } from './Direction.tsx'
import { Px } from './IconPicker.tsx'
import { TrackList, Stats } from './Tracks.tsx'
import { dismissMsg, pauseRec, resumeRec, startRec, stopRec, useTracking } from './tracking.ts'
import { fmtDist, trackStats, type Track, type TrackPt } from './logic.ts'
import { sfx } from './sfx.ts'

// My position: square dot + view cone (compass) or arrow (walking direction): two shapes, not just two colours.
const ME_HTML = `<div class="me"><div class="dir">
<svg class="cone" viewBox="0 0 24 24" shape-rendering="crispEdges"><path d="M12 12 7 1.5h10z" fill="#1a73e8aa" stroke="#0b3d91" stroke-width=".6"/></svg>
<svg class="walk" viewBox="0 0 24 24" shape-rendering="crispEdges"><path d="M12 1l5 6-5-2-5 2z" fill="#1a73e8" stroke="#fff" stroke-width=".8"/></svg>
</div><svg class="ring" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10.5" fill="none" stroke="#1e1e1e" stroke-width="1.6"/><circle cx="12" cy="12" r="10.5" fill="none" stroke="#fff" stroke-width=".8"/></svg><div class="dot"></div></div>`
type Measure = { from: string; to: [number, number]; toName?: string }

const IGN = 'https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2&STYLE=normal&TILEMATRIXSET=PM&FORMAT=image/png&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}'
const ZMIN = 8, ZMAX = 16 // z16 is enough to read trails; deeper zooms upscale z16 tiles
const MAX_TILES = 6000 // ~180 MB, stops accidental huge downloads
const urlFor = (z: number, x: number, y: number) => IGN.replace('{z}', '' + z).replace('{x}', '' + x).replace('{y}', '' + y)

// Offline first: tile from IndexedDB if downloaded, else from the network.
class OfflineIGN extends L.TileLayer {
  createTile(c: L.Coords, done: L.DoneCallback) {
    const img = document.createElement('img')
    img.alt = ''
    db.tiles.get(`${c.z}/${c.x}/${c.y}`).then(t => {
      img.onload = () => { if (t) URL.revokeObjectURL(img.src); done(undefined, img) }
      img.onerror = () => done(new Error('tile'), img)
      img.src = t ? URL.createObjectURL(t.blob) : urlFor(c.z, c.x, c.y)
    })
    return img
  }
}

export function MapView({ hikeId }: { hikeId?: string }) {
  const el = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map>(undefined)
  const me = useRef<L.Marker | undefined>(undefined)
  const accCircle = useRef<L.Circle | undefined>(undefined)
  const fitted = useRef(false)
  const gps = useGps()
  const pos: [number, number] | undefined = gps.fix && [gps.fix.lat, gps.fix.lon]
  const gpsNow = useRef<Gps>(gps); gpsNow.current = gps
  const compassNow = useRef<Compass>(undefined)
  const compass = useCompass()
  const [target, setTarget] = useState<string | null>(null)
  const [measuring, setMeasuring] = useState<string | null>(null)
  const measuringRef = useRef<string | null>(null)
  measuringRef.current = measuring
  const [measure, setMeasure] = useState<Measure | null>(null)
  // Map turns with the view cone (needs the compass); the N button brings north back up.
  const [rotating, setRotating] = useState(localStorage.getItem('rotate') !== 'off')
  const rotatingRef = useRef(rotating); rotatingRef.current = rotating
  const follow = useRef(true) // keep me centred while the map turns, until the map is dragged
  const [bearing, setBearingUi] = useState(0)
  const tracks = useLive(() => db.tracks.orderBy('date').reverse().toArray()) ?? []
  const { trail, rec, msg: recMsg } = useTracking()
  const [showTracks, setShowTracks] = useState(false)
  const [wake, setWake] = useState(localStorage.getItem('wake') === 'on')
  const [center, setCenter] = useState<[number, number]>([45.9, 6.1])
  const [date, setDate] = useState(today())
  const [busy, setBusy] = useState('')
  const [showZones, setShowZones] = useState(false)
  const zones = useLive(() => db.zones.toArray()) ?? []
  const hike = useLive(() => hikeId ? db.hikes.get(hikeId) : Promise.resolve(undefined), [hikeId])
  const pois = useLive(() => db.pois.toArray()) ?? []
  const types = useLive(() => db.poiTypes.toArray().then(sortTypes)) ?? []
  const hikes = useLive(() => db.hikes.orderBy('date').reverse().toArray()) ?? []
  const cluster = useRef<MarkerClusterGroup>(undefined)
  const [openPoi, setOpenPoi] = useState<string | null>(null)
  const [showList, setShowList] = useState(false)
  const [moving, setMoving] = useState<string | null>(null)
  const movingRef = useRef<string | null>(null)
  movingRef.current = moving
  const [bar, setBar] = useState(localStorage.getItem('mapbar') !== 'closed')

  useEffect(() => {
    const saved = JSON.parse(localStorage.getItem('view') ?? 'null')
    fitted.current = !!saved
    const m = L.map(el.current!, { zoomControl: true, rotate: true, rotateControl: false, touchRotate: false, shiftKeyRotate: false, pitchDrag: false }).setView(saved?.c ?? [45.9, 6.1], saved?.z ?? 12)
    new OfflineIGN(IGN, { maxNativeZoom: ZMAX, maxZoom: 18, minZoom: 5, attribution: '© IGN – Plan IGN v2' }).addTo(m)
    const save = () => { const c = m.getCenter(); setCenter([c.lat, c.lng]); localStorage.setItem('view', JSON.stringify({ c: [c.lat, c.lng], z: m.getZoom() })) }
    m.on('moveend', save); save()
    map.current = m
    // Clusters when zoomed out; big pixel badge with the count.
    cluster.current = new MarkerClusterGroup({
      maxClusterRadius: 45, showCoverageOnHover: false,
      iconCreateFunction: c => L.divIcon({ html: `<div class="poi cluster">${c.getChildCount()}</div>`, className: '', iconSize: [52, 52] }),
    })
    m.addLayer(cluster.current as any) // plugin types target Leaflet 2; runtime supports 1.9
    // Long press (contextmenu on touch screens) adds a point; in move mode a tap places the point.
    m.on('contextmenu', e => { if (!movingRef.current && !measuringRef.current) addPoi(e.latlng.lat, e.latlng.lng) })
    m.on('click', e => {
      if (measuringRef.current) { setMeasure({ from: measuringRef.current, to: [e.latlng.lat, e.latlng.lng] }); setMeasuring(null); return }
      if (!movingRef.current) return
      db.pois.update(movingRef.current, { lat: e.latlng.lat, lon: e.latlng.lng, ele: undefined })
      setOpenPoi(movingRef.current); setMoving(null)
    })

    // Recent trail above the saved tracks (it often follows them back); inside the rotating pane so it turns with the map.
    m.createPane('trail', m.getPane('overlayPane')!.parentElement!).style.zIndex = '450'
    m.on('dragstart', () => { follow.current = false })
    m.on('rotate', () => setBearingUi(Math.round(m.getBearing()) % 360))
    autoStartCompass()
    const off = onCompass(c => { compassNow.current = c; drawDir() })
    return () => { off(); m.remove(); me.current = undefined; accCircle.current = undefined }
  }, [])

  useEffect(() => {
    const c = cluster.current
    if (!c) return
    c.clearLayers()
    c.addLayers(pois.map(p => {
      const t = typeOf(types, p.typeId)
      const html = `<div class="poi" style="--c:${safeColor(t.color)}"><span class="ic">${iconSvg(t.icon)}</span></div>`
      return L.marker([p.lat, p.lon], { icon: L.divIcon({ html, className: '', iconSize: [48, 48], iconAnchor: [24, 24] }), title: p.name || t.name, alt: t.name })
        .on('click', () => {
          if (measuringRef.current) { setMeasure({ from: measuringRef.current, to: [p.lat, p.lon], toName: p.name || t.name }); setMeasuring(null) }
          else if (!movingRef.current) open(p.id)
        })
    }))
  }, [pois, types])

  // Keep the screen on only when asked: the GPS stops when the screen sleeps in a web app, but the screen eats the battery.
  useEffect(() => {
    localStorage.setItem('wake', wake ? 'on' : 'off')
    if (!wake) return
    let lock: WakeLockSentinel | undefined, alive = true
    const req = () => { if (document.visibilityState === 'visible') navigator.wakeLock?.request('screen').then(l => { if (alive) lock = l; else l.release() }).catch(() => {}) }
    req(); document.addEventListener('visibilitychange', req)
    return () => { alive = false; lock?.release(); document.removeEventListener('visibilitychange', req) }
  }, [wake])

  // Direction drawn straight in the DOM: compass events come ~60 times per second.
  function drawDir() {
    const m = map.current, d = me.current?.getElement()?.querySelector<HTMLElement>('.dir')
    const c = compassNow.current, h = c?.heading ?? gpsNow.current.course
    // leaflet-rotate turns the map clockwise by its bearing: heading-up means bearing = -heading.
    if (m && rotatingRef.current && c?.heading != null && Math.abs(((-c.heading - m.getBearing() + 540) % 360) - 180) >= 1) {
      m.setBearing(-c.heading)
      const f = gpsNow.current.fix
      if (f && follow.current) m.panTo([f.lat, f.lon], { animate: false }) // the map turns around its centre: keep me there
    }
    if (!d) return
    d.className = 'dir' + (h == null ? '' : c?.heading != null ? ' cone' : ' walk')
    if (h != null) d.style.transform = `rotate(${h + (m?.getBearing() ?? 0)}deg)` // marker icons stay upright on a rotated map
  }
  const setRotate = (on: boolean) => {
    setRotating(on); rotatingRef.current = on; localStorage.setItem('rotate', on ? 'on' : 'off')
    const m = map.current
    if (!m) return
    if (on) { follow.current = true; if (pos) m.setView(pos, Math.max(15, m.getZoom())) } else m.setBearing(0)
    drawDir()
  }
  // Compass button cycles: off -> compass + turning map -> (N: north up, cone kept) -> tap turns the map again -> tap: off.
  const tapCompass = () => {
    if (!compass.on) { startCompass(); setRotate(true) }
    else if (!rotating) setRotate(true)
    else { stopCompass(); setRotate(false) }
  }
  useEffect(() => {
    const m = map.current, f = gps.fix
    if (!m || !f) return
    const ll: [number, number] = [f.lat, f.lon]
    if (!me.current) {
      accCircle.current = L.circle(ll, { radius: f.acc, color: '#1a73e8', weight: 2, fillOpacity: 0.08, interactive: false }).addTo(m)
      me.current = L.marker(ll, { icon: L.divIcon({ html: ME_HTML, className: '', iconSize: [96, 96], iconAnchor: [48, 48] }), interactive: false, keyboard: false, zIndexOffset: 1000 }).addTo(m)
    }
    me.current.setLatLng(ll); accCircle.current!.setLatLng(ll).setRadius(f.acc)
    if (!fitted.current) { m.setView(ll, 14); fitted.current = true }
    else if (rotatingRef.current && compassNow.current?.heading != null && follow.current) m.panTo(ll, { animate: false })
    drawDir()
  }, [gps.fix])

  const open = (id: string) => { setOpenPoi(id); setTarget(id) }
  const tgt = pois.find(p => p.id === target)
  const mFrom = measure ? pois.find(p => p.id === measure.from) : undefined
  // Dashed lines: me -> target point, and the two-point measure.
  useEffect(() => {
    const m = map.current
    if (!m || !pos || !tgt) return
    const l = L.polyline([pos, [tgt.lat, tgt.lon]], { color: '#1e1e1e', weight: 3, dashArray: '6 8', interactive: false }).addTo(m)
    return () => { l.remove() }
  }, [gps.fix, tgt?.lat, tgt?.lon])
  useEffect(() => {
    const m = map.current
    if (!m || !measure || !mFrom) return
    const l = L.polyline([[mFrom.lat, mFrom.lon], measure.to], { color: '#7b3fb0', weight: 4, dashArray: '2 8', interactive: false }).addTo(m)
    return () => { l.remove() }
  }, [measure, mFrom?.lat, mFrom?.lon])

  // Tracks: white casing under the colour, readable on the map in full sun.
  const line = (segs: TrackPt[][], color: string, extra: L.PolylineOptions = {}) => L.layerGroup(segs.filter(s => s.length > 1).flatMap(s => {
    const ll = s.map(p => [p[0], p[1]] as [number, number])
    return [L.polyline(ll, { color: '#fff', weight: 8, opacity: .9, interactive: false, pane: extra.pane }), L.polyline(ll, { color, weight: 5, interactive: false, ...extra })]
  }))
  useEffect(() => {
    const m = map.current
    if (!m) return
    const g = L.layerGroup(tracks.filter(t => t.visible && t.id !== rec?.id).map(t => line(t.segs, safeColor(t.color)))).addTo(m)
    return () => { g.remove() }
  }, [tracks, rec?.id])
  useEffect(() => {
    const m = map.current
    if (!m || trail.length < 2) return
    const g = line([trail], '#0b3d91', { dashArray: '2 10', lineCap: 'square', pane: 'trail' }).addTo(m)
    // Start of the recent trail = where "going back" leads.
    L.marker([trail[0][0], trail[0][1]], { icon: L.divIcon({ html: '<div class="poi" style="--c:#0b3d91;width:36px;height:36px"><span class="ic">' + iconSvg('retour') + '</span></div>', className: '', iconSize: [36, 36], iconAnchor: [18, 18] }), interactive: false }).addTo(g)
    return () => { g.remove() }
  }, [trail])
  useEffect(() => {
    const m = map.current
    if (!m || !rec) return
    const g = line(rec.segs, safeColor(rec.color)).addTo(m)
    return () => { g.remove() }
  }, [rec])
  const centerTrack = (t: Track) => {
    const pts = t.segs.flat()
    if (!pts.length || !map.current) return
    if (!t.visible) db.tracks.update(t.id, { visible: true })
    follow.current = false
    map.current.fitBounds(L.latLngBounds(pts.map(p => [p[0], p[1]] as [number, number])), { padding: [30, 30] })
    setShowTracks(false)
  }
  const stop = async () => {
    if (!confirm("Arrêter l'enregistrement ?")) return
    const t = await stopRec()
    alert(t ? `Tracé enregistré : « ${t.name} », ${fmtDist(t.stats!.dist)}. Retrouve-le dans Tracés.` : 'Aucun déplacement enregistré : tracé vide supprimé.')
  }

  async function addPoi(lat: number, lon: number, ele?: number) {
    const last = localStorage.getItem('poiType')
    const typeId = last && await db.poiTypes.get(last) ? last : (await db.poiTypes.get('bivouac') ? 'bivouac' : OTHER_TYPE)
    const id = uid()
    await db.pois.add({ id, name: '', typeId, lat, lon, ele: ele == null ? undefined : Math.round(ele), note: '', date: today(), hikeId })
    open(id); sfx('pop')
  }
  const goTo = (lat: number, lon: number) => map.current?.setView([lat, lon], Math.max(15, map.current.getZoom()))
  const toggleBar = () => { localStorage.setItem('mapbar', bar ? 'closed' : 'open'); setBar(!bar) }
  const poi = pois.find(p => p.id === openPoi)

  useEffect(() => {
    const m = map.current
    if (!m || !hike?.gpx) return
    const line = L.polyline(parseGPX(hike.gpx), { color: '#d0021b', weight: 4 }).addTo(m)
    m.fitBounds(line.getBounds(), { padding: [20, 20] })
    return () => { line.remove() }
  }, [hike?.gpx])

  const downloadZone = async () => {
    const b = map.current!.getBounds()
    const tiles = tilesFor({ w: b.getWest(), s: b.getSouth(), e: b.getEast(), n: b.getNorth() }, ZMIN, ZMAX)
    if (tiles.length > MAX_TILES) return alert(`Zone trop grande (${tiles.length} tuiles). Zoome davantage : environ 20 × 20 km maximum.`)
    const name = prompt(`${tiles.length} tuiles, environ ${Math.ceil(tiles.length * 30 / 1000)} Mo. Nom de la zone :`, hike?.name ?? 'Ma zone')?.trim()
    if (!name) return
    const id = uid(), c = b.getCenter()
    await db.zones.put({ id, name, count: tiles.length, bytes: 0, failed: 0, done: false, center: [c.lat, c.lng] })
    let i = 0, n = 0, bytes = 0, failed = 0
    const worker = async () => {
      while (i < tiles.length) {
        const [z, x, y] = tiles[i++], key = `${z}/${x}/${y}`
        try {
          const t = await db.tiles.get(key)
          if (t) { if (!t.zones.includes(id)) await db.tiles.update(key, { zones: [...t.zones, id] }) }
          else {
            const r = await fetch(urlFor(z, x, y))
            if (!r.ok) throw new Error(String(r.status))
            const blob = await r.blob(); bytes += blob.size
            await db.tiles.put({ key, blob, zones: [id] })
          }
        } catch { failed++ }
        if (++n % 50 === 0) setBusy(`Téléchargement ${n}/${tiles.length}…`)
      }
    }
    setBusy('Téléchargement…')
    await Promise.all([worker(), worker(), worker(), worker()]) // 4 at a time: polite to the IGN servers
    await db.zones.update(id, { bytes, failed, done: true })
    sfx(failed ? 'alert' : 'ok')
    setBusy('')
    alert(failed ? `Terminé avec ${failed} tuiles manquantes (réseau ?). Relance le téléchargement au même endroit pour compléter.` : `Zone « ${name} » disponible hors connexion.`)
  }

  const [lat, lon] = pos ?? center
  return <div class="mapwrap" style={{ position: 'relative' }}>
    <div id="map" ref={el} />
    {moving && <div class="banner">Touche la carte à la nouvelle place du point.
      <button class="btn" onClick={() => { setOpenPoi(moving); setMoving(null) }}>Annuler</button></div>}
    {measuring && <div class="banner">Touche un autre point, ou un endroit de la carte.
      <button class="btn" onClick={() => { setOpenPoi(measuring); setMeasuring(null) }}>Annuler</button></div>}
    {poi && !moving && <PoiSheet key={poi.id} poi={poi} types={types} hikes={hikes} pos={pos} acc={gps.fix?.acc}
      onClose={() => setOpenPoi(null)} onMove={() => { setMoving(poi.id); setOpenPoi(null) }}
      onMeasure={() => { setMeasuring(poi.id); setMeasure(null); setOpenPoi(null) }}
      onCenter={() => { goTo(poi.lat, poi.lon); setOpenPoi(null) }} />}
    {showList && <PoiList pois={pois} types={types} hikes={hikes} pos={pos} onClose={() => setShowList(false)}
      onOpen={p => { goTo(p.lat, p.lon); setShowList(false); open(p.id) }} />}
    {showTracks && <TrackList tracks={tracks} hikes={hikes} hikeId={hikeId} onClose={() => setShowTracks(false)} onCenter={centerTrack} />}
    {!moving && !measuring && <div class="gpsbar">
      {compass.msg && <div class="tip">{compass.msg}</div>}
      {recMsg && <div class="tip card"><span class="grow warn">{recMsg}</span><button class="btn" aria-label="Fermer le message" onClick={dismissMsg}>✕</button></div>}
      {rec && <div class="tip card"><span class="grow"><b><Px id={rec.status === 'rec' ? 'rec' : 'pause'} /> {rec.status === 'rec' ? 'Enregistrement' : 'En pause'}</b><br />
        <Stats s={trackStats(rec.segs)} />
        {rec.status === 'rec' && <><br /><span class="warn">Garde l'app ouverte et l'écran allumé, sinon l'enregistrement s'arrête.</span></>}</span>
        {rec.status === 'rec'
          ? <button class="btn big" aria-label="Mettre en pause" onClick={pauseRec}><Px id="pause" /></button>
          : <button class="btn big" aria-label="Reprendre" onClick={resumeRec}><Px id="play" /></button>}
        <button class="btn big" aria-label="Arrêter l'enregistrement" onClick={stop}><Px id="stop" /></button></div>}
      {measure && mFrom && <div class="tip card"><span class="grow"><Px id="regle" /> <b>{mFrom.name || typeOf(types, mFrom.typeId).name}</b> → <b>{measure.toName ?? 'endroit touché'}</b><br />
        <CapLine from={[mFrom.lat, mFrom.lon]} to={measure.to} /></span>
        <button class="btn" aria-label="Effacer la mesure" onClick={() => setMeasure(null)}>✕</button></div>}
      {tgt && <div class="tip card"><span class="grow"><Px id="cible" /> <b>{tgt.name || typeOf(types, tgt.typeId).name}</b><br />
        {pos ? <CapLine from={pos} to={[tgt.lat, tgt.lon]} acc={gps.fix?.acc} heading={compass.heading} /> : 'Distance : en attente du GPS…'}</span>
        <button class="btn" aria-label="Ne plus viser ce point" onClick={() => setTarget(null)}>✕</button></div>}
      <div class="row">
        <button class={'btn big' + (compass.on ? ' on' : '')} aria-pressed={compass.on}
          aria-label={!compass.on ? 'Boussole et carte qui tourne' : rotating ? 'Couper la boussole' : 'Faire tourner la carte'}
          onClick={tapCompass}><Px id="divers" /></button>
        {bearing !== 0 && <button class="btn big north" aria-label="Remettre le nord en haut" onClick={() => setRotate(false)}>
          <Px id="nord" rot={bearing} /></button>}
        {!rec && <button class="btn big" aria-label="Enregistrer un tracé" onClick={() => startRec(hikeId)}><Px id="rec" /></button>}
        <GpsChip gps={gps} />
      </div>
    </div>}
    <div class="mapbar">
      {!bar ? <button class="btn" onClick={toggleBar}>▾ Outils</button> : <div class="tip">
        <Sun date={date} lat={lat} lon={lon} />
        <div class="row" style={{ marginTop: '4px' }}>
          <input type="date" style={{ width: 'auto', minHeight: '36px', padding: '2px 6px' }} value={date} onChange={e => setDate(e.currentTarget.value || today())} />
          <span class="muted" style={{ color: '#ccc' }}>{pos ? 'à ma position' : 'au centre de la carte'}</span>
        </div>
        <div class="row" style={{ marginTop: '4px' }}>
          <button class="btn" disabled={!pos} onClick={() => pos && addPoi(pos[0], pos[1], gps.fix?.alt)}>＋ Point ici</button>
          <button class="btn" onClick={() => setShowList(true)}><Px id="epingle" /> Points ({pois.length})</button>
          <button class="btn" onClick={() => setShowTracks(true)}><Px id="trace" /> Tracés ({tracks.length})</button>
          <button class="btn" aria-label="Réduire la barre" onClick={toggleBar}>▴</button>
        </div>
        <div class="row" style={{ marginTop: '4px' }}>
          {pos && <button class="btn" onClick={() => map.current?.setView(pos, Math.max(14, map.current.getZoom()))}><Px id="position" /> Moi</button>}
          <button class="btn" disabled={!!busy} onClick={downloadZone}>{busy || <><Px id="flecheBas" /> Zone</>}</button>
          <button class="btn" onClick={() => setShowZones(!showZones)}>Zones ({zones.length})</button>
          {'wakeLock' in navigator && <button class="btn" aria-pressed={wake} onClick={() => setWake(!wake)}><Px id={wake ? 'soleil' : 'lune'} /> {wake ? 'Écran allumé' : 'Veille'}</button>}
        </div>
        {showZones && <div class="list" style={{ marginTop: '6px' }}>
          {zones.map(z => <div class="row">
            <button class="btn grow" onClick={() => map.current?.setView(z.center, 13)}>{z.name} · {(z.bytes / 1e6).toFixed(0)} Mo{z.done ? (z.failed ? ` · ${z.failed} manquantes` : '') : ' · incomplète'}</button>
            <button class="btn danger" onClick={() => confirm(`Supprimer la zone « ${z.name} » du téléphone ?`) && deleteZone(z.id)}>✕</button>
          </div>)}
          {!zones.length && <p>Aucune zone. Cadre la zone voulue puis « Zone » (avec du réseau).</p>}
        </div>}
        <p class="muted" style={{ color: '#ccc', margin: '4px 0 0' }}>Appui long sur la carte : ajouter un point.</p>
      </div>}
    </div>
  </div>
}

// GPS state in words (not only colour): refused, searching, accuracy, low battery.
function GpsChip({ gps }: { gps: Gps }) {
  const f = gps.fix, low = gps.battery != null && gps.battery < 0.2
  const [q, ic, text] = gps.error ? ['bad', 'interdit', gps.error]
    : !f ? ['mid', 'gps', 'Recherche du GPS…']
    : f.acc <= 15 ? ['good', 'gps', `±${Math.round(f.acc)} m`]
    : f.acc <= 50 ? ['mid', 'gps', `±${Math.round(f.acc)} m · précision moyenne`]
    : ['bad', 'gps', `±${Math.round(f.acc)} m · précision mauvaise`]
  return <span class={'chip ' + q} role="status"><Px id={ic} /> {text}{low && <> · <Px id="elec" /> {Math.round(gps.battery! * 100)} % : batterie faible</>}</span>
}
