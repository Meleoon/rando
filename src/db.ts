import Dexie, { liveQuery, type EntityTable } from 'dexie'
import { useEffect, useState } from 'preact/hooks'
import { DEFAULT_POI_TYPES, OTHER_TYPE, type Hike, type Item, type Note, type Pack, type Poi, type PoiType, type Track } from './logic.ts'

export type Tile = { key: string; blob: Blob; zones: string[] }
export type Zone = { id: string; name: string; count: number; bytes: number; failed: number; done: boolean; center: [number, number] }

export const db = new Dexie('rando') as Dexie & {
  items: EntityTable<Item, 'id'>; packs: EntityTable<Pack, 'id'>; notes: EntityTable<Note, 'id'>
  hikes: EntityTable<Hike, 'id'>; tiles: EntityTable<Tile, 'key'>; zones: EntityTable<Zone, 'id'>
  pois: EntityTable<Poi, 'id'>; poiTypes: EntityTable<PoiType, 'id'>; tracks: EntityTable<Track, 'id'>
}
db.version(1).stores({ items: 'id, category', packs: 'id', notes: 'id, updatedAt', hikes: 'id, date', tiles: 'key, *zones', zones: 'id' })
db.version(2).stores({ items: 'id, category, barcode' }) // v2: barcode index, existing items untouched
// v3: map points of interest and their types. Default types for existing (upgrade) and new (populate) databases.
db.version(3).stores({ pois: 'id, typeId, hikeId', poiTypes: 'id' }).upgrade(tx => tx.table('poiTypes').bulkPut(DEFAULT_POI_TYPES))
db.version(4).stores({ tracks: 'id, date, hikeId, status' }) // v4: recorded / imported tracks
db.on('populate', tx => { tx.table('poiTypes').bulkPut(DEFAULT_POI_TYPES) })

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
const photoOut = async <T extends { photo?: Blob }>(x: T) => ({ ...x, photo: x.photo ? await toDataURL(x.photo) : undefined })
const photoIn = async <T extends { photo?: unknown }>(x: T) => ({
  ...x, photo: typeof x.photo === 'string' && x.photo.startsWith('data:image/') ? await (await fetch(x.photo)).blob() : undefined,
})

export async function exportAll() {
  const items = await Promise.all((await db.items.toArray()).map(photoOut))
  const pois = await Promise.all((await db.pois.toArray()).map(photoOut))
  return JSON.stringify({ app: 'rando', version: 3, exportedAt: new Date().toISOString(), items, packs: await db.packs.toArray(), notes: await db.notes.toArray(), hikes: await db.hikes.toArray(), pois, poiTypes: await db.poiTypes.toArray(), tracks: await db.tracks.toArray() })
}

export async function importAll(json: string) {
  const d = JSON.parse(json)
  if (d?.app !== 'rando' || ![d.items, d.packs, d.notes, d.hikes].every(Array.isArray)) throw new Error("Ce fichier n'est pas une sauvegarde de l'application")
  const items: Item[] = await Promise.all(d.items.map(photoIn))
  // Backups made before map points existed have no pois/poiTypes: keep the phone's current ones.
  const pois: Poi[] | undefined = Array.isArray(d.pois) ? await Promise.all(d.pois.map(photoIn)) : undefined
  const types: PoiType[] | undefined = Array.isArray(d.poiTypes) && d.poiTypes.some((t: PoiType) => t.id === OTHER_TYPE) ? d.poiTypes : undefined
  const tracks: Track[] | undefined = Array.isArray(d.tracks) ? d.tracks : undefined // older backups: keep the phone's tracks
  await db.transaction('rw', [db.items, db.packs, db.notes, db.hikes, db.pois, db.poiTypes, db.tracks], async () => {
    await Promise.all([db.items.clear(), db.packs.clear(), db.notes.clear(), db.hikes.clear()])
    await db.items.bulkPut(items); await db.packs.bulkPut(d.packs); await db.notes.bulkPut(d.notes); await db.hikes.bulkPut(d.hikes)
    if (pois) { await db.pois.clear(); await db.pois.bulkPut(pois) }
    if (types) { await db.poiTypes.clear(); await db.poiTypes.bulkPut(types) }
    if (tracks) { await db.tracks.clear(); await db.tracks.bulkPut(tracks) }
  })
}

export async function deleteItem(id: string) {
  await db.transaction('rw', db.items, db.packs, async () => {
    await db.items.delete(id)
    await db.packs.toCollection().modify(p => { p.entries = p.entries.filter(e => e.itemId !== id) })
  })
}

// Points of a deleted type are kept and moved to "Autre".
export async function deletePoiType(id: string) {
  if (id === OTHER_TYPE) return
  await db.transaction('rw', db.pois, db.poiTypes, async () => {
    await db.pois.where('typeId').equals(id).modify({ typeId: OTHER_TYPE })
    await db.poiTypes.delete(id)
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
