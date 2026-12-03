import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseCSV, parseLighterPack, totals, tilesFor, parseGPX, lon2x, lat2y, normBarcode, validBarcode, parseWeight, fromOPF, fromUPC, distance, fmtDist, parseWaypoints, toGPX, planImport, safeColor, sortTypes, DEFAULT_POI_TYPES, OTHER_TYPE, type Item, type Poi } from '../src/logic.ts'
import { ICONS, ICON_GROUPS, PALETTE } from '../src/icons.ts'

test('CSV: quotes, escaped quotes, CRLF, semicolons', () => {
  assert.deepEqual(parseCSV('a,"b,c","d ""e"""\r\n1,2,3\n'), [['a', 'b,c', 'd "e"'], ['1', '2', '3']])
  assert.deepEqual(parseCSV('x;y\n1;2'), [['x', 'y'], ['1', '2']])
})

test('LighterPack import converts units and statuses', () => {
  let n = 0
  const csv = 'Item Name,Category,desc,qty,weight,unit,url,price,worn,consumable\nTente,Shelter,Duo,1,2,lb,,,,\nVeste,Clothing,,1,300,g,,,Worn,\nBarre,Food,,3,1,oz,,,,1\n'
  const { items, entries } = parseLighterPack(csv, () => String(n++))
  assert.equal(items[0].weight, 907); assert.equal(items[0].category, 'abri')
  assert.deepEqual(entries.map(e => e.status), ['pack', 'worn', 'consumable'])
  assert.equal(entries[2].qty, 3)
})

test('pack totals', () => {
  const mk = (id: string, category: string, weight: number, volume: number, specs = {}): Item =>
    ({ id, name: id, brand: '', model: '', category, weight, volume, specs, note: '', url: '' })
  const items = new Map([mk('sac', 'sac', 1000, 0, { capacite: '40' }), mk('mat', 'matelas', 500, 2), mk('veste', 'vetement', 300, 1), mk('repas', 'nourriture', 100, 0.5)].map(i => [i.id, i]))
  const t = totals({ id: 'p', name: 'hiver', target: 0, entries: [
    { itemId: 'sac', qty: 1, status: 'pack' }, { itemId: 'mat', qty: 1, status: 'pack' },
    { itemId: 'veste', qty: 1, status: 'worn' }, { itemId: 'repas', qty: 2, status: 'consumable' }, { itemId: 'gone', qty: 1, status: 'pack' },
  ] }, items)
  assert.deepEqual(t, { total: 2000, worn: 300, consumable: 200, base: 1500, volume: 3, capacity: 40 })
})

test('tile math', () => {
  assert.equal(lon2x(0, 1), 1); assert.equal(lat2y(0.1, 1), 0)
  assert.equal(tilesFor({ w: 5, s: 45, e: 5.01, n: 45.01 }, 10, 10).length, 1)
  // ~20 km square at z10..16 stays in the thousands, not more
  const n = tilesFor({ w: 6, s: 45, e: 6.25, n: 45.18 }, 10, 16).length
  assert.ok(n > 1500 && n < 4000, String(n))
})

test('GPX points', () => {
  assert.deepEqual(parseGPX('<gpx><trk><trkseg><trkpt lat="45.1" lon="6.2"><ele>1</ele></trkpt><trkpt lon="6.3" lat="45.2"/></trkseg></trk></gpx>'), [[45.1, 6.2], [45.2, 6.3]])
})

test('icons are 12x12', () => {
  for (const [k, rows] of Object.entries(ICONS)) {
    assert.equal(rows.length, 12, k)
    rows.forEach((r, i) => {
      assert.equal(r.length, 12, `${k} row ${i}`)
      for (const c of r) assert.ok(c === '.' || PALETTE[c], `${k} row ${i}: colour ${c}`)
    })
  }
  const offered = ICON_GROUPS.flatMap(([, list]) => list.map(([id]) => id))
  assert.deepEqual(offered.filter(id => !ICONS[id]), [], 'picker lists unknown icons')
  assert.deepEqual(Object.keys(ICONS).filter(id => !offered.includes(id)), [], 'icons missing from picker')
})


test('barcodes: check digit and UPC/EAN normalisation', () => {
  assert.ok(validBarcode('0040818066478')) // EAN-13, Therm-a-Rest NeoAir XLite
  assert.ok(validBarcode('040818066478')) // same as UPC-A
  assert.ok(validBarcode('3608439581571'))
  assert.ok(validBarcode('96385074')) // EAN-8
  assert.ok(!validBarcode('0040818066477'))
  assert.ok(!validBarcode('12345'))
  assert.equal(normBarcode('040818066478'), normBarcode('0040818066478'))
})

test('weights from lookup services', () => {
  assert.equal(parseWeight('0.8 Pounds'), 363)
  assert.equal(parseWeight('12 oz'), 340)
  assert.equal(parseWeight('1,2 kg'), 1200)
  assert.equal(parseWeight('350 g'), 350)
  assert.equal(parseWeight(''), 0)
})

test('lookup responses (recorded from the real APIs)', () => {
  const upc = fromUPC({ code: 'OK', total: 1, items: [{ ean: '0040818066478', title: 'Thermarest NeoAir Xlite Sleeping Pad (Regular)', brand: 'Thermarest', model: '1210260516516', weight: '0.8 Pounds', category: 'Sporting Goods > Outdoor Recreation > Camping & Hiking > Sleeping Pads' }] })
  assert.equal(upc?.brand, 'Thermarest'); assert.equal(upc?.weight, 363); assert.equal(upc?.category, 'matelas')
  assert.equal(fromUPC({ code: 'OK', total: 0, items: [] }), null)
  const opf = fromOPF({ code: '3608439581571', product: { brands: 'Quechua', categories_tags: ['fr:Loisirs', 'fr:Sport outdoor'], product_name: 'air basic 140' }, status: 1 })
  assert.equal(opf?.brand, 'Quechua'); assert.equal(opf?.name, 'air basic 140')
  assert.equal(fromOPF({ code: '0040818066478', status: 0, status_verbose: 'product not found' }), null)
})

test('built-in catalogue entries are valid', async () => {
  const { CATEGORIES } = await import('../src/logic.ts')
  const cat = JSON.parse((await import('node:fs')).readFileSync(new URL('../src/catalogue.json', import.meta.url), 'utf8'))
  for (const e of cat) {
    assert.ok(validBarcode(e.barcode) && normBarcode(e.barcode) === e.barcode, e.barcode)
    assert.ok(e.name && CATEGORIES[e.category], e.barcode)
    assert.equal(typeof e.weight, 'number')
  }
  assert.equal(new Set(cat.map((e: { barcode: string }) => e.barcode)).size, cat.length, 'duplicate barcode')
})

test('GPX track ignores waypoints; single quotes accepted', () => {
  assert.deepEqual(parseGPX(`<gpx><wpt lat="1" lon="2"/><trk><trkseg><trkpt lat='45.1' lon='6.2'/></trkseg></trk></gpx>`), [[45.1, 6.2]])
})

test('distance', () => {
  const d = distance([45.8326, 6.8652], [45.9237, 6.8694]) // Mont Blanc -> Chamonix ≈ 10.1 km
  assert.ok(Math.abs(d - 10140) < 150, String(d))
  assert.equal(fmtDist(850.4), '850 m'); assert.equal(fmtDist(12345), '12,3 km')
})

test('POI GPX round trip (escaping, types, elevation, date)', () => {
  const pois: Poi[] = [
    { id: '1', name: 'Lac <bleu> & "calme"', typeId: 'bivouac', lat: 45.123456, lon: 6.654321, ele: 2104, note: "l'eau\nest froide", date: '2026-08-14' },
    { id: '2', name: '', typeId: 'inconnu', lat: -1.5, lon: -70.25, note: '', date: '2026-08-15' },
  ]
  const back = parseWaypoints(toGPX(pois, DEFAULT_POI_TYPES))
  assert.equal(back.length, 2)
  assert.deepEqual(back[0], { name: 'Lac <bleu> & "calme"', lat: 45.123456, lon: 6.654321, ele: 2104, date: '2026-08-14', note: "l'eau\nest froide", type: 'Bivouac' })
  assert.equal(back[1].name, 'Autre'); assert.equal(back[1].type, 'Autre'); assert.equal(back[1].ele, undefined)
  assert.ok(DEFAULT_POI_TYPES.some(t => t.id === OTHER_TYPE))
})

test('waypoints from other apps: CDATA, entities, self-closing, bad coords', () => {
  const w = parseWaypoints(`<gpx><wpt lon="6.1" lat="45.2"><name><![CDATA[Source & co]]></name><sym>Water Source</sym><cmt>&#233;t&#xE9;</cmt></wpt><wpt lat="45" lon="6"/><wpt lat="999" lon="6"><name>x</name></wpt></gpx>`)
  assert.equal(w.length, 2)
  assert.deepEqual(w[0], { name: 'Source & co', lat: 45.2, lon: 6.1, ele: undefined, date: undefined, note: 'été', type: 'Water Source' })
})

test('GPX import plan: type matching, new types, duplicates', () => {
  let n = 0
  const existing: Poi[] = [{ id: 'e', name: 'Déjà là', typeId: 'eau', lat: 45, lon: 6, note: '', date: '2026-01-01' }]
  const r = planImport([
    { name: 'Même endroit', lat: 45.00001, lon: 6, note: '', type: "Point d'eau" },
    { name: 'Bivouac du lac', lat: 45.1, lon: 6.1, note: '', type: 'bivouac' },
    { name: 'Photo', lat: 45.2, lon: 6.2, note: '', type: 'Point photo', date: '2026-07-01' },
    { name: 'Photo 2', lat: 45.3, lon: 6.3, note: '', type: 'point PHOTO' },
    { name: 'Sans type', lat: 45.4, lon: 6.4, note: '', type: '' },
  ], existing, DEFAULT_POI_TYPES, () => 'id' + n++, '2026-12-03')
  assert.equal(r.skipped, 1)
  assert.equal(r.newTypes.length, 1); assert.equal(r.newTypes[0].name, 'Point photo')
  assert.deepEqual(r.pois.map(p => p.typeId), ['bivouac', r.newTypes[0].id, r.newTypes[0].id, OTHER_TYPE])
  assert.deepEqual(r.pois.map(p => p.date), ['2026-12-03', '2026-07-01', '2026-12-03', '2026-12-03'])
})

test('POI default types use existing icons; colours are sanitised', async () => {
  const { ICONS } = await import('../src/icons.ts')
  for (const t of DEFAULT_POI_TYPES) assert.ok(ICONS[t.icon], t.icon)
  assert.equal(safeColor('#A1b2C3'), '#A1b2C3'); assert.equal(safeColor('red;background:url(x)'), '#777777')
})

test('POI types display order', () => {
  const mine = { id: 'x', name: 'Point photo', color: '#d81b60', icon: 'appareilPhoto' }
  const ids = sortTypes([...DEFAULT_POI_TYPES].reverse().concat(mine)).map(t => t.id)
  assert.deepEqual(ids, [...DEFAULT_POI_TYPES.slice(0, -1).map(t => t.id), 'x', OTHER_TYPE])
})

test('bearing, cap and walking direction', async () => {
  const { bearing, cardinal, fmtCap, smoothAngle, course } = await import('../src/logic.ts')
  const a: [number, number] = [45, 6]
  assert.ok(Math.abs(bearing(a, [45.01, 6])) < 0.01)            // north
  assert.ok(Math.abs(bearing(a, [45, 6.01]) - 90) < 0.1)        // east
  assert.ok(Math.abs(bearing(a, [44.99, 6]) - 180) < 0.01)      // south
  assert.ok(Math.abs(bearing(a, [45, 5.99]) - 270) < 0.1)       // west
  assert.equal(cardinal(359), 'N'); assert.equal(cardinal(44), 'NE'); assert.equal(cardinal(225), 'SO')
  assert.equal(fmtCap(5.4), '005° N'); assert.equal(fmtCap(359.7), '000° N'); assert.equal(fmtCap(-90), '270° O')
  assert.equal(smoothAngle(undefined, 10), 10)
  const s = smoothAngle(350, 10, 0.5); assert.ok(s < 1 || s > 359)  // wraps through north, not through south
  assert.equal(course([[45, 6]]), undefined)
  assert.equal(course([[45, 6], [45.0001, 6]]), undefined)         // 11 m: not enough to know the direction
  const c = course([[45.001, 6.001], [45.0001, 6], [45.0005, 6]])!; assert.ok(c < 5 || c > 355)
})

test('track filter, 2 km trail, stats, simplification, GPX round trip', async () => {
  const L = await import('../src/logic.ts')
  const m = 1 / 111320 // ≈ 1 m of latitude
  const p = (n: number, s: number, ele: number | null = null): import('../src/logic.ts').TrackPt => [45 + n * m, 6, ele, s * 1000]
  // filter
  assert.equal(L.keepFix(undefined, p(0, 0), 50), false)          // too imprecise
  assert.equal(L.keepFix(undefined, p(0, 0), 8), true)
  assert.equal(L.keepFix(p(0, 0), p(3, 5), 8), false)              // 3 m: standing still
  assert.equal(L.keepFix(p(0, 0), p(10, 8), 8), true)              // 10 m in 8 s: walking
  assert.equal(L.keepFix(p(0, 0), p(500, 5), 8), false)            // 500 m in 5 s: GPS jump
  assert.equal(L.keepFix(p(0, 0), p(500, 120), 8), true)           // after a long gap: accepted
  // trail: keep the last 2 km actually walked (back and forth counts)
  const walk = Array.from({ length: 301 }, (_, i) => p(i < 150 ? i * 10 : (300 - i) * 10, i * 8))
  assert.ok(Math.abs(L.pathLength(walk) - 3000) < 5)
  const tail = L.trimWalked(walk, 2000)
  assert.ok(L.pathLength(tail) <= 2000 && L.pathLength(tail) > 1980)
  assert.equal(tail.at(-1), walk.at(-1))
  // stats: jitter of ±4 m is ignored, a real 100 m climb is counted
  const climb = [p(0, 0, 1000), p(10, 10, 1004), p(20, 20, 997), p(30, 30, 1050), p(40, 40, 1100), p(50, 50, 1060)]
  const st = L.trackStats([climb, [p(100, 100, 1060), p(110, 110, 1060)]])
  assert.equal(st.up, 100); assert.equal(st.down, 40)
  assert.ok(Math.abs(st.dist - 60) < 1); assert.equal(st.time, 60) // the pause between segments is not counted
  assert.equal(L.fmtDur(3725), '1 h 02'); assert.equal(L.fmtDur(600), '10 min')
  // simplification: a straight line collapses, a corner is kept
  const line = Array.from({ length: 50 }, (_, i) => p(i * 10, i))
  assert.equal(L.simplify(line).length, 2)
  const corner: import('../src/logic.ts').TrackPt[] = [...line, [45 + 490 * m, 6.001, null, 60000], [45 + 490 * m, 6.002, null, 61000]]
  assert.equal(L.simplify(corner).length, 3)
  const outBack = [...line, ...line.slice(0, -1).reverse().map((q, i) => [q[0], q[1], null, 50000 + i * 1000] as import('../src/logic.ts').TrackPt)]
  const ob = L.simplify(outBack)
  assert.equal(ob.length, 3); assert.ok(Math.abs(L.pathLength(ob) - L.pathLength(outBack)) < 1) // turnaround kept
  // GPX
  const t = { id: 'a', name: 'Lac & col', color: '#d23a3a', date: '2026-07-01', visible: true, status: 'done' as const, segs: [climb, [p(100, 100)]] }
  const back = L.parseTracks(L.tracksToGPX([t]))
  assert.equal(back.length, 1); assert.equal(back[0].name, 'Lac & col'); assert.equal(back[0].segs.length, 2)
  assert.deepEqual(back[0].segs[0][3], [45 + 30 * m, 6, 1050, 30000].map((v, i) => i < 2 ? Number(v.toFixed(6)) : v))
  assert.equal(back[0].segs[1][0][2], null)
  // other apps: a route and a track without elevation/time; the old reader still gets the line
  const other = '<gpx><rte><name>R</name><rtept lat="45.1" lon="6.1"/><rtept lat="45.2" lon="6.2"/></rte><trk><trkseg><trkpt lat="44" lon="5"></trkpt></trkseg></trk></gpx>'
  const o = L.parseTracks(other)
  assert.equal(o.length, 2); assert.equal(o[0].name, 'R'); assert.deepEqual(o[1].segs[0][0], [44, 5, null, 0])
  assert.equal(L.parseGPX(L.tracksToGPX([t])).length, climb.length + 1)
})
