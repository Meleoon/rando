// Pure logic, no browser or DB: reusable as-is in a future native app.

export type Status = 'worn' | 'pack' | 'consumable'
export type Item = {
  id: string; name: string; brand: string; model: string; category: string
  weight: number /* g */; volume: number /* L, packed */
  specs: Record<string, string>; note: string; url: string; photo?: Blob
  barcode?: string /* EAN/UPC digits, normalised with normBarcode */
  icon?: string /* id from icons.ts; default = category icon */
}
export type Entry = { itemId: string; qty: number; status: Status }
export type Pack = { id: string; name: string; target: number /* g, compared to total */; entries: Entry[]; icon?: string }
export type Note = { id: string; title: string; body: string; packId?: string; hikeId?: string; updatedAt: number }
export type Hike = { id: string; name: string; date: string; packId?: string; lat?: number; lon?: number; gpx?: string; icon?: string }

export const CATEGORIES: Record<string, { label: string; fields: [string, string][] }> = {
  abri: { label: 'Abri / tente', fields: [['poidsMini', 'Poids mini (g)'], ['places', 'Places']] },
  couchage: { label: 'Sac de couchage', fields: [['tConfort', 'T° confort (°C)'], ['tLimite', 'T° limite (°C)']] },
  matelas: { label: 'Matelas', fields: [['rValue', 'R-value'], ['epaisseur', 'Épaisseur (cm)']] },
  sac: { label: 'Sac à dos', fields: [['capacite', 'Capacité (L)']] },
  vetement: { label: 'Vêtement', fields: [['couche', 'Couche (base, chaude, pluie)']] },
  cuisine: { label: 'Cuisine', fields: [] },
  eau: { label: 'Eau', fields: [['contenance', 'Contenance (L)']] },
  elec: { label: 'Électronique', fields: [['mAh', 'Capacité (mAh)']] },
  soin: { label: 'Hygiène & soins', fields: [] },
  nourriture: { label: 'Nourriture', fields: [['kcal', 'Calories (kcal)']] },
  divers: { label: 'Divers', fields: [] },
}

const num = (s: string | undefined) => Number(String(s ?? '').replace(',', '.')) || 0

export function totals(pack: Pack, items: Map<string, Item>) {
  const t = { total: 0, worn: 0, consumable: 0, base: 0, volume: 0, capacity: 0 }
  for (const e of pack.entries) {
    const it = items.get(e.itemId)
    if (!it) continue
    const w = it.weight * e.qty
    t.total += w
    if (e.status === 'worn') t.worn += w
    if (e.status === 'consumable') t.consumable += w
    if (it.category === 'sac') t.capacity += num(it.specs.capacite) * e.qty
    else if (e.status !== 'worn') t.volume += it.volume * e.qty
  }
  t.base = t.total - t.worn - t.consumable // standard "base weight": in the bag, without consumables
  return t
}

export const kg = (g: number) => (g / 1000).toFixed(2).replace('.', ',') + ' kg'

// RFC 4180-ish CSV: quotes, escaped quotes, CRLF.
export function parseCSV(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = [], cell = '', q = false
  const head = text.split('\n')[0]
  const sep = head.includes(';') && !head.includes(',') ? ';' : ',' // French Excel exports use ';'
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++ }
      else if (c === '"') q = false
      else cell += c
    } else if (c === '"') q = true
    else if (c === sep) { row.push(cell); cell = '' }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++
      row.push(cell); cell = ''
      if (row.some(x => x !== '')) rows.push(row)
      row = []
    } else cell += c
  }
  row.push(cell)
  if (row.some(x => x !== '')) rows.push(row)
  return rows
}

const UNIT: Record<string, number> = { g: 1, gram: 1, grams: 1, kg: 1000, oz: 28.3495, ounce: 28.3495, lb: 453.592, lbs: 453.592, pound: 453.592 }
const CAT_WORDS: [RegExp, string][] = [
  [/tent|tarp|abri|shelter|bivy/i, 'abri'], [/sleep.*bag|quilt|duvet|couchage/i, 'couchage'],
  [/pad|mat(tress)?|matelas/i, 'matelas'], [/pack|sac/i, 'sac'], [/cloth|wear|vêt|vet|jacket|veste/i, 'vetement'],
  [/cook|kitchen|stove|cuisine|réchaud/i, 'cuisine'], [/water|eau|filter|filtre/i, 'eau'],
  [/elec|phone|batter|light|lamp/i, 'elec'], [/hyg|first|aid|toilet|soin|pharma/i, 'soin'], [/food|nourr|meal|snack/i, 'nourriture'],
]
export const guessCategory = (s: string) => CAT_WORDS.find(([r]) => r.test(s))?.[1] ?? 'divers'

// LighterPack export columns: Item Name, Category, desc, qty, weight, unit, url, price, worn, consumable
export function parseLighterPack(text: string, newId: () => string) {
  const [head, ...rows] = parseCSV(text)
  if (!head) throw new Error('Fichier vide')
  const col = (n: string) => head.findIndex(h => h.trim().toLowerCase() === n)
  const [iName, iCat, iDesc, iQty, iW, iU, iUrl, iWorn, iCons] =
    ['item name', 'category', 'desc', 'qty', 'weight', 'unit', 'url', 'worn', 'consumable'].map(col)
  if (iName < 0 || iW < 0) throw new Error('Colonnes « Item Name » et « weight » introuvables (format LighterPack attendu)')
  const items: Item[] = [], entries: Entry[] = []
  for (const r of rows) {
    const name = r[iName]?.trim()
    if (!name) continue
    const unit = UNIT[(r[iU] ?? 'g').trim().toLowerCase()] ?? 1
    const item: Item = {
      id: newId(), name, brand: '', model: r[iDesc]?.trim() ?? '', category: guessCategory(r[iCat] ?? ''),
      weight: Math.round(num(r[iW]) * unit), volume: 0, specs: {}, note: r[iCat] ? `Catégorie LighterPack : ${r[iCat]}` : '', url: r[iUrl]?.trim() ?? '',
    }
    items.push(item)
    const flag = (i: number) => i >= 0 && !!r[i]?.trim()
    entries.push({ itemId: item.id, qty: Math.max(1, num(r[iQty]) || 1), status: flag(iWorn) ? 'worn' : flag(iCons) ? 'consumable' : 'pack' })
  }
  return { items, entries }
}

// Web Mercator tile math (slippy map / WMTS "PM" matrix set).
export const lon2x = (lon: number, z: number) => Math.floor(((lon + 180) / 360) * 2 ** z)
export const lat2y = (lat: number, z: number) => {
  const r = (lat * Math.PI) / 180
  return Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * 2 ** z)
}
export function tilesFor(b: { w: number; s: number; e: number; n: number }, zmin: number, zmax: number) {
  const out: [number, number, number][] = []
  for (let z = zmin; z <= zmax; z++)
    for (let x = lon2x(b.w, z); x <= lon2x(b.e, z); x++)
      for (let y = lat2y(b.n, z); y <= lat2y(b.s, z); y++) out.push([z, x, y])
  return out
}

const attr = (tag: string, name: string) => new RegExp(`\\b${name}=["']([-\\d.]+)["']`).exec(tag)?.[1]

// Track/route points only: waypoints (<wpt>) are places, not part of the line.
export function parseGPX(xml: string): [number, number][] {
  const pts: [number, number][] = []
  for (const m of xml.matchAll(/<(?:trkpt|rtept)\b[^>]*>/g)) {
    const lat = attr(m[0], 'lat'), lon = attr(m[0], 'lon')
    if (lat && lon) pts.push([+lat, +lon])
  }
  return pts
}

// Starter catalogue: generic typical values, no brand data.
export const STARTER: Omit<Item, 'id'>[] = [
  ['Tente 1 place', 'abri', 1100, 3, { poidsMini: '950', places: '1' }],
  ['Tarp', 'abri', 400, 1, { poidsMini: '350', places: '1' }],
  ['Sac de couchage été', 'couchage', 700, 4, { tConfort: '10', tLimite: '5' }],
  ['Sac de couchage hiver', 'couchage', 1500, 9, { tConfort: '-5', tLimite: '-12' }],
  ['Matelas gonflable', 'matelas', 450, 1, { rValue: '3', epaisseur: '6' }],
  ['Matelas hiver', 'matelas', 600, 1.5, { rValue: '7', epaisseur: '7' }],
  ['Matelas mousse', 'matelas', 400, 8, { rValue: '2', epaisseur: '2' }],
  ['Sac à dos 40 L', 'sac', 1000, 0, { capacite: '40' }],
  ['Sac à dos 60 L', 'sac', 1600, 0, { capacite: '60' }],
  ['Veste de pluie', 'vetement', 300, 1, { couche: 'pluie' }],
  ['Doudoune', 'vetement', 350, 2, { couche: 'chaude' }],
  ['Réchaud + popote', 'cuisine', 300, 1, {}],
  ['Gourde 1 L', 'eau', 150, 1, { contenance: '1' }],
  ['Frontale', 'elec', 80, 0.1, {}],
  ['Batterie externe', 'elec', 200, 0.2, { mAh: '10000' }],
  ['Trousse de secours', 'soin', 150, 0.5, {}],
  ['Repas lyophilisé', 'nourriture', 130, 0.5, { kcal: '600' }],
].map(([name, category, weight, volume, specs]) => ({
  name, category, weight, volume, specs, brand: '', model: '', note: 'Valeur typique, à ajuster', url: '',
} as Omit<Item, 'id'>))

// --- Barcodes (EAN-8, UPC-A, EAN-13, GTIN-14) ---

// UPC-A (12 digits) is EAN-13 with a leading 0: store one form so both scans match.
export const normBarcode = (s: string) => {
  const d = s.replace(/\D/g, '')
  return d.length === 12 ? '0' + d : d
}

// GS1 check digit: weights 3,1,3,1… from the right, excluding the check digit.
export function validBarcode(s: string) {
  const d = s.replace(/\D/g, '')
  if (![8, 12, 13, 14].includes(d.length)) return false
  let sum = 0
  for (let i = d.length - 2, w = 3; i >= 0; i--, w = 4 - w) sum += +d[i] * w
  return (10 - (sum % 10)) % 10 === +d[d.length - 1]
}

const WEIGHT_UNIT: [RegExp, number][] = [[/kg|kilo/i, 1000], [/lb|pound/i, 453.592], [/oz|ounce/i, 28.3495], [/g/i, 1]]
// "0.8 Pounds", "12 oz", "1,2 kg" -> grams (0 if unknown)
export function parseWeight(s = '') {
  const m = /([\d.,]+)\s*([a-z]+)/i.exec(s)
  const f = m && WEIGHT_UNIT.find(([r]) => r.test(m[2]))?.[1]
  return m && f ? Math.round(Number(m[1].replace(',', '.')) * f) : 0
}

export type Found = Partial<Pick<Item, 'name' | 'brand' | 'model' | 'category' | 'weight' | 'volume' | 'specs' | 'url' | 'note'>> & { source: string }

// Open Products Facts /api/v2/product/<code>.json
export function fromOPF(j: any): Found | null {
  const p = j?.status === 1 && j.product
  if (!p?.product_name) return null
  const name = String(p.product_name).trim(), brand = String(p.brands ?? '').split(',')[0].trim()
  return { source: 'Open Products Facts', name, brand, model: name, category: guessCategory(`${(p.categories_tags ?? []).join(' ')} ${name}`) }
}

// UPCitemdb /prod/trial/lookup?upc=<code>. Its "model" is a shop SKU and "weight" often the shipping weight.
export function fromUPC(j: any): Found | null {
  const it = j?.code === 'OK' && j.items?.[0]
  if (!it?.title) return null
  const weight = parseWeight(it.weight)
  return {
    source: 'UPCitemdb', name: it.title, brand: it.brand ?? '', model: it.title, weight,
    category: guessCategory(`${it.category ?? ''} ${it.title}`),
    note: weight ? `Poids importé (${it.weight}) : souvent le poids d'expédition, à vérifier.` : '',
  }
}

// Built-in catalogue (src/catalogue.json, maintained in the git repo): an Item without id/photo.
export type CatalogueEntry = Omit<Item, 'id' | 'photo'> & { barcode: string }

// --- Points of interest ---

export type PoiType = { id: string; name: string; color: string; icon: string }
export type Poi = {
  id: string; name: string; typeId: string; lat: number; lon: number; ele?: number /* m */
  note: string; date: string /* YYYY-MM-DD */; photo?: Blob; hikeId?: string
}
export const OTHER_TYPE = 'autre' // fallback type, cannot be deleted
export const DEFAULT_POI_TYPES: PoiType[] = [
  { id: 'bivouac', name: 'Bivouac', color: '#2e8b3a', icon: 'abri' },
  { id: 'objectif', name: 'Objectif / sommet', color: '#c62828', icon: 'sommet' },
  { id: 'eau', name: "Point d'eau", color: '#1e6fd9', icon: 'goutte' },
  { id: 'refuge', name: 'Refuge', color: '#7a4a1e', icon: 'cabane' },
  { id: 'vue', name: 'Point de vue', color: '#7b3fb0', icon: 'jumelles' },
  { id: 'danger', name: 'Danger', color: '#e65c00', icon: 'danger' },
  { id: 'depart', name: 'Départ / arrivée', color: '#111111', icon: 'damier' },
  { id: 'ravito', name: 'Ravitaillement', color: '#b8860b', icon: 'pain' },
  { id: 'parking', name: 'Parking / accès', color: '#4a6a8a', icon: 'parking' },
  { id: OTHER_TYPE, name: 'Autre', color: '#777777', icon: 'epingle' },
]

// Great-circle distance in metres.
export function distance([lat1, lon1]: [number, number], [lat2, lon2]: [number, number]) {
  const r = Math.PI / 180, dLat = (lat2 - lat1) * r, dLon = (lon2 - lon1) * r
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(dLon / 2) ** 2
  return 2 * 6371000 * Math.asin(Math.sqrt(h))
}
export const fmtDist = (m: number) => m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(1).replace('.', ',')} km`

const XML_ESC: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }
const esc = (s: string) => s.replace(/[&<>"']/g, c => XML_ESC[c])
const NAMED: Record<string, string> = { lt: '<', gt: '>', quot: '"', apos: "'", amp: '&' }
const unesc = (s: string) => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
  .replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (all, e: string) =>
    e[0] !== '#' ? NAMED[e.toLowerCase()] ?? all : String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : +e.slice(1)))

export type Waypoint = { name: string; lat: number; lon: number; ele?: number; date?: string; note: string; type: string }

export function parseWaypoints(xml: string): Waypoint[] {
  const out: Waypoint[] = []
  for (const m of xml.matchAll(/<wpt\b([^>]*?)(?:\/>|>([\s\S]*?)<\/wpt>)/g)) {
    const lat = Number(attr(m[1], 'lat')), lon = Number(attr(m[1], 'lon')), body = m[2] ?? ''
    if (!attr(m[1], 'lat') || !isFinite(lat) || !isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) continue
    const tag = (t: string) => { const v = new RegExp(`<${t}\\b[^>]*>([\\s\\S]*?)</${t}>`).exec(body)?.[1]; return v == null ? '' : unesc(v).trim() }
    const ele = parseFloat(tag('ele'))
    out.push({
      name: tag('name'), lat, lon, ele: isFinite(ele) ? Math.round(ele) : undefined,
      date: /^\d{4}-\d{2}-\d{2}/.exec(tag('time'))?.[0], note: tag('desc') || tag('cmt'), type: tag('type') || tag('sym'),
    })
  }
  return out
}

export function toGPX(pois: Poi[], types: PoiType[]) {
  const typeName = (id: string) => types.find(t => t.id === id)?.name ?? 'Autre'
  const wpts = pois.map(p => [
    `  <wpt lat="${p.lat.toFixed(6)}" lon="${p.lon.toFixed(6)}">`,
    p.ele != null ? `    <ele>${p.ele}</ele>` : '',
    `    <time>${p.date}T12:00:00Z</time>`,
    `    <name>${esc(p.name || typeName(p.typeId))}</name>`,
    p.note ? `    <desc>${esc(p.note)}</desc>` : '',
    `    <sym>${esc(typeName(p.typeId))}</sym>`,
    `    <type>${esc(typeName(p.typeId))}</type>`,
    '  </wpt>',
  ].filter(Boolean).join('\n'))
  return `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Rando" xmlns="http://www.topografix.com/GPX/1/1">\n${wpts.join('\n')}\n</gpx>\n`
}

// GPX import plan: match types by name (creating unknown ones), skip points already at the same place (< 5 m).
export function planImport(wps: Waypoint[], existing: Poi[], types: PoiType[], newId: () => string, day: string) {
  const all = [...types], newTypes: PoiType[] = [], pois: Poi[] = []
  let skipped = 0
  for (const w of wps) {
    if ([...existing, ...pois].some(p => distance([p.lat, p.lon], [w.lat, w.lon]) < 5)) { skipped++; continue }
    let t = w.type ? all.find(t => t.name.toLowerCase() === w.type.toLowerCase()) : undefined
    if (!t && w.type) { t = { id: newId(), name: w.type, color: '#777777', icon: 'epingle' }; all.push(t); newTypes.push(t) }
    pois.push({ id: newId(), name: w.name, typeId: t?.id ?? OTHER_TYPE, lat: w.lat, lon: w.lon, ele: w.ele, note: w.note, date: w.date ?? day })
  }
  return { pois, newTypes, skipped }
}

export const safeColor = (c: string) => /^#[\da-f]{6}$/i.test(c) ? c : '#777777' // colours end up in marker HTML

// Display order: default types as listed, then the user's own (by name), "Autre" last.
export function sortTypes(ts: PoiType[]) {
  const rank = (t: PoiType) => t.id === OTHER_TYPE ? 1e9 : (DEFAULT_POI_TYPES.findIndex(d => d.id === t.id) + 1 || 1e6)
  return [...ts].sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name))
}

// ---- Direction: bearings, compass smoothing, walking direction ----
const RAD = Math.PI / 180
/** Initial great-circle bearing from a to b, degrees clockwise from north. */
export function bearing([lat1, lon1]: [number, number], [lat2, lon2]: [number, number]) {
  const y = Math.sin((lon2 - lon1) * RAD) * Math.cos(lat2 * RAD)
  const x = Math.cos(lat1 * RAD) * Math.sin(lat2 * RAD) - Math.sin(lat1 * RAD) * Math.cos(lat2 * RAD) * Math.cos((lon2 - lon1) * RAD)
  return (Math.atan2(y, x) / RAD + 360) % 360
}
const CARD = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO']
export const cardinal = (deg: number) => CARD[Math.round(((deg % 360) + 360) % 360 / 45) % 8]
export const fmtCap = (deg: number) => `${String(Math.round(((deg % 360) + 360) % 360) % 360).padStart(3, '0')}° ${cardinal(deg)}`
/** Low-pass filter on angles that handles the 359° → 0° wrap. */
export function smoothAngle(prev: number | undefined, next: number, k = 0.3) {
  if (prev == null) return next
  const d = ((next - prev + 540) % 360) - 180
  return (prev + k * d + 360) % 360
}
/** Walking direction: bearing from the latest fix at least `min` m behind the last one (GPS heading is too noisy on foot). */
export function course(fixes: [number, number][], min = 30): number | undefined {
  const last = fixes.at(-1)
  if (last) for (let i = fixes.length - 2; i >= 0; i--) if (distance(fixes[i], last) >= min) return bearing(fixes[i], last)
}

// ---- Recorded tracks and recent trail ----
export type TrackPt = [lat: number, lon: number, ele: number | null, t: number]
export type Track = {
  id: string; name: string; color: string; date: string; hikeId?: string; visible: boolean
  status: 'rec' | 'pause' | 'done'
  segs: TrackPt[][] // a new segment after each pause or interruption: gaps are not counted
  stats?: TrackStats // computed from the raw points before simplification
}
export type TrackStats = { dist: number; time: number; up: number; down: number; speed: number }
const ll = (p: TrackPt): [number, number] => [p[0], p[1]]

export const MAX_ACC = 30, MIN_STEP = 5, MAX_SPEED = 12 // m, m, m/s
/** GPS noise filter: drop imprecise fixes, jitter while standing still, and jumps faster than anyone walks. */
export function keepFix(prev: TrackPt | undefined, p: TrackPt, acc: number) {
  if (acc > MAX_ACC) return false
  if (!prev) return true
  const d = distance(ll(prev), ll(p)), dt = (p[3] - prev[3]) / 1000
  if (d < Math.max(MIN_STEP, acc / 2)) return false
  return dt > 60 || d / Math.max(dt, 1) <= MAX_SPEED // after a long gap, accept: the previous point may be the wrong one
}
export const pathLength = (pts: TrackPt[]) => pts.reduce((s, p, i) => i ? s + distance(ll(pts[i - 1]), ll(p)) : 0, 0)
/** Most recent part of the walk whose walked length is at most `max` metres. */
export function trimWalked(pts: TrackPt[], max: number) {
  let sum = 0
  for (let i = pts.length - 1; i > 0; i--) {
    sum += distance(ll(pts[i - 1]), ll(pts[i]))
    if (sum > max) return pts.slice(i)
  }
  return pts
}
export function trackStats(segs: TrackPt[][]): TrackStats {
  let dist = 0, time = 0, up = 0, down = 0
  for (const s of segs) {
    dist += pathLength(s)
    if (s.length > 1) time += (s[s.length - 1][3] - s[0][3]) / 1000
    let ref: number | undefined // 10 m hysteresis: GPS altitude jitters by several metres
    for (const p of s) {
      if (p[2] == null) continue
      if (ref == null) { ref = p[2]; continue }
      const d = p[2] - ref
      if (d >= 10) { up += d; ref = p[2] } else if (d <= -10) { down -= d; ref = p[2] }
    }
  }
  return { dist, time, up: Math.round(up), down: Math.round(down), speed: time > 0 ? dist / time * 3.6 : 0 }
}
export const fmtDur = (s: number) => { const m = Math.round(s / 60); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}` }

/** Douglas-Peucker: drops points closer than `tol` metres to the simplified line (keeps the shape, ~5-10x smaller). */
export function simplify(pts: TrackPt[], tol = 3): TrackPt[] {
  if (pts.length < 3) return pts
  const c = Math.cos(pts[0][0] * RAD), xy = pts.map(p => [p[1] * 111320 * c, p[0] * 111320])
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1
  const stack: [number, number][] = [[0, pts.length - 1]]
  while (stack.length) {
    const [a, b] = stack.pop()!, [x1, y1] = xy[a], [x2, y2] = xy[b], dx = x2 - x1, dy = y2 - y1, l2 = dx * dx + dy * dy
    let max = 0, idx = -1
    for (let i = a + 1; i < b; i++) {
      // Distance to the segment, not the infinite line: an out-and-back on the same path keeps its turnaround.
      const [x, y] = xy[i], u = l2 ? Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / l2)) : 0
      const d = Math.hypot(x - x1 - u * dx, y - y1 - u * dy)
      if (d > max) { max = d; idx = i }
    }
    if (max > tol) { keep[idx] = 1; stack.push([a, idx], [idx, b]) }
  }
  return pts.filter((_, i) => keep[i])
}

export function tracksToGPX(tracks: Track[]) {
  const pt = (p: TrackPt) => `<trkpt lat="${p[0].toFixed(6)}" lon="${p[1].toFixed(6)}">${p[2] != null ? `<ele>${Math.round(p[2] * 10) / 10}</ele>` : ''}${p[3] ? `<time>${new Date(p[3]).toISOString()}</time>` : ''}</trkpt>`
  const trk = tracks.map(t => `  <trk><name>${esc(t.name)}</name>\n${t.segs.filter(s => s.length).map(s => `    <trkseg>\n      ${s.map(pt).join('\n      ')}\n    </trkseg>`).join('\n')}\n  </trk>`)
  return `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Rando" xmlns="http://www.topografix.com/GPX/1/1">\n${trk.join('\n')}\n</gpx>\n`
}
/** Tracks (<trk>, one segment per <trkseg>) and routes (<rte>) with elevation and time when present. */
export function parseTracks(xml: string) {
  const out: { name: string; segs: TrackPt[][] }[] = []
  for (const [blk] of xml.matchAll(/<(trk|rte)\b[\s\S]*?<\/\1>/g)) {
    const name = unesc(/<name>([\s\S]*?)<\/name>/.exec(blk.replace(/<(trkpt|rtept)\b[\s\S]*?<\/\1>/g, ''))?.[1] ?? '').trim()
    const parts = blk.startsWith('<rte') ? [blk] : [...blk.matchAll(/<trkseg\b[\s\S]*?<\/trkseg>/g)].map(m => m[0])
    const segs = parts.map(part => [...part.matchAll(/<(trkpt|rtept)\b([^>]*?)(?:\/>|>([\s\S]*?)<\/\1>)/g)].flatMap((m): TrackPt[] => {
      const lat = Number(attr(`<p ${m[2]}>`, 'lat')), lon = Number(attr(`<p ${m[2]}>`, 'lon'))
      if (!(Math.abs(lat) <= 90 && Math.abs(lon) <= 180) || !m[2].includes('lat')) return []
      const ele = /<ele>\s*([-\d.]+)/.exec(m[3] ?? '')?.[1], time = Date.parse(/<time>([^<]+)<\/time>/.exec(m[3] ?? '')?.[1] ?? '')
      return [[lat, lon, ele == null ? null : Number(ele), Number.isNaN(time) ? 0 : time]]
    })).filter(s => s.length)
    if (segs.length) out.push({ name, segs })
  }
  return out
}
