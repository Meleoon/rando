import { useEffect, useRef, useState } from 'preact/hooks'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { MarkerClusterGroup } from 'leaflet.markercluster'
import { db, deleteZone, uid, useLive } from './db.ts'
import { OTHER_TYPE, parseGPX, safeColor, sortTypes, tilesFor } from './logic.ts'
import { Sun, today } from './Sun.tsx'
import { iconSvg } from './icons.ts'
import { PoiList, PoiSheet, typeOf } from './Poi.tsx'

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
  const me = useRef<L.CircleMarker | undefined>(undefined)
  const [pos, setPos] = useState<[number, number]>()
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
  const alt = useRef<number>(undefined) // last GPS altitude, if the phone gives one
  const [openPoi, setOpenPoi] = useState<string | null>(null)
  const [showList, setShowList] = useState(false)
  const [moving, setMoving] = useState<string | null>(null)
  const movingRef = useRef<string | null>(null)
  movingRef.current = moving
  const [bar, setBar] = useState(localStorage.getItem('mapbar') !== 'closed')

  useEffect(() => {
    const saved = JSON.parse(localStorage.getItem('view') ?? 'null')
    const m = L.map(el.current!, { zoomControl: true }).setView(saved?.c ?? [45.9, 6.1], saved?.z ?? 12)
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
    m.on('contextmenu', e => { if (!movingRef.current) addPoi(e.latlng.lat, e.latlng.lng) })
    m.on('click', e => {
      if (!movingRef.current) return
      db.pois.update(movingRef.current, { lat: e.latlng.lat, lon: e.latlng.lng, ele: undefined })
      setOpenPoi(movingRef.current); setMoving(null)
    })

    let first = true
    const watch = navigator.geolocation.watchPosition(p => {
      const ll: [number, number] = [p.coords.latitude, p.coords.longitude]
      setPos(ll); alt.current = p.coords.altitude ?? undefined
      me.current ??= L.circleMarker(ll, { radius: 8, color: '#fff', weight: 3, fillColor: '#1a73e8', fillOpacity: 1 }).addTo(m)
      me.current.setLatLng(ll)
      if (first && !saved) m.setView(ll, 14)
      first = false
    }, () => {}, { enableHighAccuracy: true })

    // Keep the screen on while the map is open (GPS stops when the screen sleeps in a web app).
    let lock: WakeLockSentinel | undefined
    const wake = () => navigator.wakeLock?.request('screen').then(l => { lock = l }).catch(() => {})
    wake(); document.addEventListener('visibilitychange', wake)
    return () => { navigator.geolocation.clearWatch(watch); lock?.release(); document.removeEventListener('visibilitychange', wake); m.remove(); me.current = undefined }
  }, [])

  useEffect(() => {
    const c = cluster.current
    if (!c) return
    c.clearLayers()
    c.addLayers(pois.map(p => {
      const t = typeOf(types, p.typeId)
      const html = `<div class="poi" style="--c:${safeColor(t.color)}"><span class="ic">${iconSvg(t.icon)}</span></div>`
      return L.marker([p.lat, p.lon], { icon: L.divIcon({ html, className: '', iconSize: [48, 48], iconAnchor: [24, 24] }), title: p.name || t.name, alt: t.name })
        .on('click', () => { if (!movingRef.current) setOpenPoi(p.id) })
    }))
  }, [pois, types])

  async function addPoi(lat: number, lon: number, ele?: number) {
    const last = localStorage.getItem('poiType')
    const typeId = last && await db.poiTypes.get(last) ? last : (await db.poiTypes.get('bivouac') ? 'bivouac' : OTHER_TYPE)
    const id = uid()
    await db.pois.add({ id, name: '', typeId, lat, lon, ele: ele == null ? undefined : Math.round(ele), note: '', date: today(), hikeId })
    setOpenPoi(id)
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
    setBusy('')
    alert(failed ? `Terminé avec ${failed} tuiles manquantes (réseau ?). Relance le téléchargement au même endroit pour compléter.` : `Zone « ${name} » disponible hors connexion.`)
  }

  const [lat, lon] = pos ?? center
  return <div style={{ position: 'relative' }}>
    <div id="map" ref={el} />
    {moving && <div class="banner">Touche la carte à la nouvelle place du point.
      <button class="btn" onClick={() => { setOpenPoi(moving); setMoving(null) }}>Annuler</button></div>}
    {poi && !moving && <PoiSheet key={poi.id} poi={poi} types={types} hikes={hikes} pos={pos}
      onClose={() => setOpenPoi(null)} onMove={() => { setMoving(poi.id); setOpenPoi(null) }}
      onCenter={() => { goTo(poi.lat, poi.lon); setOpenPoi(null) }} />}
    {showList && <PoiList pois={pois} types={types} hikes={hikes} pos={pos} onClose={() => setShowList(false)}
      onOpen={p => { goTo(p.lat, p.lon); setShowList(false); setOpenPoi(p.id) }} />}
    <div class="mapbar">
      {!bar ? <button class="btn" onClick={toggleBar}>▾ Outils</button> : <div class="tip">
        <Sun date={date} lat={lat} lon={lon} />
        <div class="row" style={{ marginTop: '4px' }}>
          <input type="date" style={{ width: 'auto', minHeight: '36px', padding: '2px 6px' }} value={date} onChange={e => setDate(e.currentTarget.value || today())} />
          <span class="muted" style={{ color: '#ccc' }}>{pos ? 'à ma position' : 'au centre de la carte'}</span>
        </div>
        <div class="row" style={{ marginTop: '4px' }}>
          <button class="btn" disabled={!pos} onClick={() => pos && addPoi(pos[0], pos[1], alt.current)}>＋ Point ici</button>
          <button class="btn" onClick={() => setShowList(true)}>📌 Points ({pois.length})</button>
          <button class="btn" aria-label="Réduire la barre" onClick={toggleBar}>▴</button>
        </div>
        <div class="row" style={{ marginTop: '4px' }}>
          {pos && <button class="btn" onClick={() => map.current?.setView(pos, Math.max(14, map.current.getZoom()))}>📍</button>}
          <button class="btn" disabled={!!busy} onClick={downloadZone}>{busy || '⬇ Zone'}</button>
          <button class="btn" onClick={() => setShowZones(!showZones)}>Zones ({zones.length})</button>
        </div>
        {showZones && <div class="list" style={{ marginTop: '6px' }}>
          {zones.map(z => <div class="row">
            <button class="btn grow" onClick={() => map.current?.setView(z.center, 13)}>{z.name} · {(z.bytes / 1e6).toFixed(0)} Mo{z.done ? (z.failed ? ` · ${z.failed} manquantes` : '') : ' · incomplète'}</button>
            <button class="btn danger" onClick={() => confirm(`Supprimer la zone « ${z.name} » du téléphone ?`) && deleteZone(z.id)}>✕</button>
          </div>)}
          {!zones.length && <p>Aucune zone. Cadre la zone voulue puis « ⬇ Zone » (avec du réseau).</p>}
        </div>}
        <p class="muted" style={{ color: '#ccc', margin: '4px 0 0' }}>Appui long sur la carte : ajouter un point.</p>
      </div>}
    </div>
  </div>
}
