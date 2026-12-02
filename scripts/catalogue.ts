// Adds products to the built-in barcode catalogue (src/catalogue.json), shipped inside the app.
// Usage: node scripts/catalogue.ts 0040818066478 3608439581571 ...
// Looks up Open Products Facts, then UPCitemdb (free plan: 100 lookups/day, ~1 every 10 s).
// Edit src/catalogue.json by hand afterwards to fix weights or add specs (R-value, temperatures…).
import { readFileSync, writeFileSync } from 'node:fs'
import { fromOPF, fromUPC, normBarcode, validBarcode, type CatalogueEntry } from '../src/logic.ts'

const FILE = new URL('../src/catalogue.json', import.meta.url)
const cat: CatalogueEntry[] = JSON.parse(readFileSync(FILE, 'utf8'))
const get = (u: string) => fetch(u, { headers: { Accept: 'application/json' } }).then(r => r.ok ? r.json() : null).catch(() => null)

for (const arg of process.argv.slice(2)) {
  const code = normBarcode(arg)
  if (!validBarcode(code)) { console.log(`${arg} : code invalide`); continue }
  if (cat.some(c => c.barcode === code)) { console.log(`${code} : déjà dans le catalogue`); continue }
  const found = fromOPF(await get(`https://world.openproductsfacts.org/api/v2/product/${code}.json?fields=product_name,brands,categories_tags`))
    ?? fromUPC(await get(`https://api.upcitemdb.com/prod/trial/lookup?upc=${code}`))
  if (!found) { console.log(`${code} : introuvable (à ajouter à la main dans src/catalogue.json)`); continue }
  const { source, ...rest } = found
  cat.push({ barcode: code, name: '', brand: '', model: '', category: 'divers', weight: 0, volume: 0, specs: {}, note: '', url: '', ...rest, note: [rest.note, `Source : ${source}`].filter(Boolean).join(' ') })
  console.log(`${code} : ${found.brand} – ${found.name} (${source})`)
  await new Promise(r => setTimeout(r, 10_000)) // UPCitemdb free plan sustainable rate
}
writeFileSync(FILE, JSON.stringify(cat, null, 2) + '\n')
