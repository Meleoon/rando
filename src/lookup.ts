import { db } from './db.ts'
import { fromOPF, type Found, type Item } from './logic.ts'
import catalogue from './catalogue.json'

// Barcode lookup, most local first:
// 1. the phone's own items  2. the catalogue shipped in the repo (offline)  3. Open Products Facts (online only).
export async function lookup(code: string): Promise<{ mine?: Item; found?: Found }> {
  const mine = await db.items.where('barcode').equals(code).first()
  if (mine) return { mine }
  const c = catalogue.find(e => e.barcode === code)
  if (c) return { found: { ...c, source: 'catalogue de l\'app' } }
  if (!navigator.onLine) return {}
  const j = await fetch(`https://world.openproductsfacts.org/api/v2/product/${code}.json?fields=product_name,brands,categories_tags`, { signal: AbortSignal.timeout(8000) })
    .then(r => r.ok ? r.json() : null).catch(() => null)
  return { found: fromOPF(j) ?? undefined }
}
