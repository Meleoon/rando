import { useEffect, useState } from 'preact/hooks'
import { db, deleteItem, uid, useLive } from './db.ts'
import { CATEGORIES, normBarcode, validBarcode, type Item } from './logic.ts'
import { lookup } from './lookup.ts'
import { Scanner } from './Scanner.tsx'
import { IconField, Px } from './IconPicker.tsx'

// Shrink photos to 800 px JPEG so hundreds of items stay small on the phone.
export async function shrink(file: File): Promise<Blob> {
  const img = await createImageBitmap(file)
  const s = Math.min(1, 800 / Math.max(img.width, img.height))
  const c = document.createElement('canvas')
  c.width = img.width * s; c.height = img.height * s
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
  return new Promise((ok, ko) => c.toBlob(b => b ? ok(b) : ko(new Error('Photo illisible')), 'image/jpeg', 0.8))
}

export function ItemForm({ item, onClose }: { item: Item | null; onClose: () => void }) {
  const [f, setF] = useState<Item>(item ?? { id: uid(), name: '', brand: '', model: '', category: 'divers', weight: 0, volume: 0, specs: {}, note: '', url: '' })
  const all = useLive(() => db.items.toArray()) ?? []
  const [photoUrl, setPhotoUrl] = useState<string>()
  useEffect(() => {
    if (!f.photo) return setPhotoUrl(undefined)
    const u = URL.createObjectURL(f.photo); setPhotoUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [f.photo])

  const set = (patch: Partial<Item>) => setF({ ...f, ...patch })
  const brands = [...new Set(all.map(i => i.brand).filter(Boolean))]
  const models = [...new Set(all.filter(i => !f.brand || i.brand === f.brand).map(i => i.model).filter(Boolean))]
  // Assisted entry: same brand + model already in the catalogue -> prefill its data.
  const onModel = (model: string) => {
    const twin = all.find(i => i.id !== f.id && i.model === model && (!f.brand || i.brand === f.brand))
    set(twin && !f.weight ? { model, brand: twin.brand, category: twin.category, weight: twin.weight, volume: twin.volume, specs: { ...twin.specs }, name: f.name || twin.name } : { model })
  }
  const [scanning, setScanning] = useState(false)
  const [scanMsg, setScanMsg] = useState('')
  const saved = all.some(i => i.id === f.id)
  const onCode = async (code: string) => {
    setScanning(false); setScanMsg('Recherche…')
    const { mine, found } = await lookup(code)
    if (mine && mine.id !== f.id && confirm(`Déjà dans ton inventaire : « ${mine.name} ». Ouvrir cette fiche ?`)) {
      setF(mine); return setScanMsg('Fiche existante ouverte.')
    }
    // Prefill only empty fields: never overwrite what was already typed.
    const fill: Partial<Item> = { barcode: code }
    for (const k of ['name', 'brand', 'model', 'url'] as const) if (!f[k] && found?.[k]) fill[k] = found[k]
    if (!f.weight && found?.weight) fill.weight = found.weight
    if (!f.volume && found?.volume) fill.volume = found.volume
    if (f.category === 'divers' && found?.category) fill.category = found.category
    if (found?.specs) fill.specs = { ...found.specs, ...f.specs }
    if (found?.note) fill.note = [f.note, found.note].filter(Boolean).join('\n')
    setF({ ...f, ...fill })
    setScanMsg(found ? `Trouvé (${found.source}) : vérifie, complète (poids, R-value…) puis Enregistrer.`
      : `${navigator.onLine ? 'Produit inconnu' : 'Hors ligne et produit inconnu'} : complète la fiche, elle sera retrouvée au prochain scan de ce code.`)
  }
  const save = async () => {
    if (!f.name.trim()) return alert('Donne un nom à cet équipement')
    const barcode = f.barcode ? normBarcode(f.barcode) : undefined
    if (barcode && !validBarcode(barcode)) return alert('Code-barres invalide (vérifie les chiffres) ou laisse le champ vide.')
    await db.items.put({ ...f, name: f.name.trim(), barcode }); onClose()
  }
  const remove = async () => { if (confirm(`Supprimer « ${f.name} » de l'inventaire et de tous les sacs ?`)) { await deleteItem(f.id); onClose() } }
  const n = (v: string) => Math.max(0, Number(v.replace(',', '.')) || 0)
  const cat = CATEGORIES[f.category] ?? CATEGORIES.divers

  return <div class="modal"><div class="panel">
    <h2>{saved ? 'Modifier' : 'Nouvel'} équipement</h2>
    <div class="row">
      <label class="f grow">Code-barres<input inputMode="numeric" value={f.barcode ?? ''} onInput={e => set({ barcode: e.currentTarget.value.replace(/\D/g, '') || undefined })} /></label>
      <button class="btn" onClick={() => setScanning(true)}><Px id="appareilPhoto" /> Scanner</button>
    </div>
    {scanMsg && <p class="muted">{scanMsg}</p>}
    <div class="row">
      <IconField value={f.icon} fallback={f.category} auto="Icône de la catégorie" onPick={icon => set({ icon })} />
      <label class="f grow">Nom<input value={f.name} onInput={e => set({ name: e.currentTarget.value })} /></label>
    </div>
    <div class="row">
      <label class="f grow">Marque<input list="brands" value={f.brand} onInput={e => set({ brand: e.currentTarget.value })} /></label>
      <label class="f grow">Modèle<input list="models" value={f.model} onInput={e => onModel(e.currentTarget.value)} /></label>
    </div>
    <datalist id="brands">{brands.map(b => <option value={b} />)}</datalist>
    <datalist id="models">{models.map(m => <option value={m} />)}</datalist>
    <label class="f">Catégorie<select value={f.category} onChange={e => set({ category: e.currentTarget.value })}>
      {Object.entries(CATEGORIES).map(([k, c]) => <option value={k}>{c.label}</option>)}</select></label>
    <div class="row">
      <label class="f grow">{f.category === 'abri' ? 'Poids complet (g)' : 'Poids (g)'}
        <input type="number" inputMode="numeric" value={f.weight || ''} onInput={e => set({ weight: n(e.currentTarget.value) })} /></label>
      <label class="f grow">Volume rangé (L)<input type="number" inputMode="decimal" step="0.1" value={f.volume || ''} onInput={e => set({ volume: n(e.currentTarget.value) })} /></label>
    </div>
    {cat.fields.map(([k, l]) => <label class="f">{l}
      <input value={f.specs[k] ?? ''} onInput={e => set({ specs: { ...f.specs, [k]: e.currentTarget.value } })} /></label>)}
    <label class="f">Lien fiche produit<input type="url" value={f.url} onInput={e => set({ url: e.currentTarget.value })} /></label>
    <label class="f">Note<textarea style={{ minHeight: '80px' }} value={f.note} onInput={e => set({ note: e.currentTarget.value })} /></label>
    <label class="f">Photo<input type="file" accept="image/*" onChange={async e => {
      const file = e.currentTarget.files?.[0]
      if (file) try { set({ photo: await shrink(file) }) } catch (err) { alert(String(err)) }
    }} /></label>
    {photoUrl && <><img class="photo" src={photoUrl} alt="" /><button class="btn" onClick={() => set({ photo: undefined })}>Retirer la photo</button></>}
    <div class="row" style={{ marginTop: '10px' }}>
      <button class="btn grow" onClick={save}>Enregistrer</button>
      <button class="btn" onClick={onClose}>Annuler</button>
      {saved && <button class="btn danger" onClick={remove}>Supprimer</button>}
    </div>
  </div>
    {scanning && <Scanner onCode={onCode} onClose={() => setScanning(false)} />}
  </div>
}
