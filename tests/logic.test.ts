import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseCSV, parseLighterPack, totals, tilesFor, parseGPX, lon2x, lat2y, normBarcode, validBarcode, parseWeight, fromOPF, fromUPC, type Item } from '../src/logic.ts'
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
