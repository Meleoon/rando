import Dexie, { liveQuery, type EntityTable } from 'dexie'
import { useEffect, useState } from 'preact/hooks'
import type { Hike, Item, Note, Pack } from './logic.ts'

export type Tile = { key: string; blob: Blob; zones: string[] }
export type Zone = { id: string; name: string; count: number; bytes: number; failed: number; done: boolean; center: [number, number] }

export const db = new Dexie('rando') as Dexie & {
  items: EntityTable<Item, 'id'>; packs: EntityTable<Pack, 'id'>; notes: EntityTable<Note, 'id'>
  hikes: EntityTable<Hike, 'id'>; tiles: EntityTable<Tile, 'key'>; zones: EntityTable<Zone, 'id'>
}
db.version(1).stores({ items: 'id, category', packs: 'id', notes: 'id, updatedAt', hikes: 'id, date', tiles: 'key, *zones', zones: 'id' })
db.version(2).stores({ items: 'id, category, barcode' }) // v2: barcode index, existing items untouched

export const uid = () => crypto.randomUUID()

export function useLive<T>(fn: () => Promise<T>, deps: unknown[] = []): T | undefined {
  const [v, setV] = useState<T>()
  useEffect(() => {
    const s = liveQuery(fn).subscribe({ next: setV, error: console.error })
    return () => s.unsubscribe()
  }, deps)
  return v
}

const toDataURL = (b: Blob) => new Promise<string>((ok, ko) => {
  const r = new FileReader(); r.onload = () => ok(r.result as string); r.onerror = ko; r.readAsDataURL(b)
})

// Backup = everything except map tiles (they can be downloaded again).
export async function exportAll() {
  const items = await Promise.all((await db.items.toArray()).map(async i => ({ ...i, photo: i.photo ? await toDataURL(i.photo) : undefined })))
  return JSON.stringify({ app: 'rando', version: 1, exportedAt: new Date().toISOString(), items, packs: await db.packs.toArray(), notes: await db.notes.toArray(), hikes: await db.hikes.toArray() })
}

export async function importAll(json: string) {
  const d = JSON.parse(json)
  if (d?.app !== 'rando' || ![d.items, d.packs, d.notes, d.hikes].every(Array.isArray)) throw new Error("Ce fichier n'est pas une sauvegarde de l'application")
  const items = await Promise.all(d.items.map(async (i: Item & { photo?: string }) => ({
    ...i, photo: typeof i.photo === 'string' && i.photo.startsWith('data:image/') ? await (await fetch(i.photo)).blob() : undefined,
  })))
  await db.transaction('rw', [db.items, db.packs, db.notes, db.hikes], async () => {
    await Promise.all([db.items.clear(), db.packs.clear(), db.notes.clear(), db.hikes.clear()])
    await db.items.bulkPut(items); await db.packs.bulkPut(d.packs); await db.notes.bulkPut(d.notes); await db.hikes.bulkPut(d.hikes)
  })
}

export async function deleteItem(id: string) {
  await db.transaction('rw', db.items, db.packs, async () => {
    await db.items.delete(id)
    await db.packs.toCollection().modify(p => { p.entries = p.entries.filter(e => e.itemId !== id) })
  })
}

export async function deleteZone(id: string) {
  await db.transaction('rw', db.tiles, db.zones, async () => {
    for (const t of await db.tiles.where('zones').equals(id).toArray()) {
      const zones = t.zones.filter(z => z !== id)
      zones.length ? await db.tiles.update(t.key, { zones }) : await db.tiles.delete(t.key)
    }
    await db.zones.delete(id)
  })
}

export const download = (name: string, text: string, type = 'application/json') => {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
