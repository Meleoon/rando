import { useEffect, useState } from 'preact/hooks'
import { db, deleteItem, uid, useLive } from './db.ts'
import { CATEGORIES, type Item } from './logic.ts'

// Shrink photos to 800 px JPEG so hundreds of items stay small on the phone.
async function shrink(file: File): Promise<Blob> {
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
  const save = async () => {
    if (!f.name.trim()) return alert('Donne un nom à cet équipement')
    await db.items.put({ ...f, name: f.name.trim() }); onClose()
  }
  const remove = async () => { if (confirm(`Supprimer « ${f.name} » de l'inventaire et de tous les sacs ?`)) { await deleteItem(f.id); onClose() } }
  const n = (v: string) => Math.max(0, Number(v.replace(',', '.')) || 0)
  const cat = CATEGORIES[f.category] ?? CATEGORIES.divers

  return <div class="modal"><div class="panel">
    <h2>{item ? 'Modifier' : 'Nouvel'} équipement</h2>
    <label class="f">Nom<input value={f.name} onInput={e => set({ name: e.currentTarget.value })} /></label>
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
      {item && <button class="btn danger" onClick={remove}>Supprimer</button>}
    </div>
  </div></div>
}
