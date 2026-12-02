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

export function parseGPX(xml: string): [number, number][] {
  const pts: [number, number][] = []
  for (const m of xml.matchAll(/<(?:trkpt|rtept|wpt)\b[^>]*>/g)) {
    const lat = /lat="([-\d.]+)"/.exec(m[0]), lon = /lon="([-\d.]+)"/.exec(m[0])
    if (lat && lon) pts.push([+lat[1], +lon[1]])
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
