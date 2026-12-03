import { useState } from 'preact/hooks'
import { db, uid, useLive } from './db.ts'
import { CATEGORIES, kg, totals, type Item, type Pack, type Status } from './logic.ts'
import { Icon, IconField } from './IconPicker.tsx'
import { longPressDrag, wasDragging } from './drag.ts'
import { ItemForm } from './ItemForm.tsx'

const STATUS: [Status, string][] = [['pack', 'Dans le sac'], ['worn', 'Porté'], ['consumable', 'Consommable']]

async function addToPack(packId: string, itemId: string) {
  const status: Status = (await db.items.get(itemId))?.category === 'nourriture' ? 'consumable' : 'pack'
  await db.packs.where('id').equals(packId).modify(p => {
    const e = p.entries.find(e => e.itemId === itemId)
    if (e) e.qty++
    else p.entries.push({ itemId, qty: 1, status })
  })
}
const removeFromPack = (packId: string, itemId: string) =>
  db.packs.where('id').equals(packId).modify(p => { p.entries = p.entries.filter(e => e.itemId !== itemId) })

export function Inventory() {
  const items = useLive(() => db.items.orderBy('category').toArray()) ?? []
  const packs = useLive(() => db.packs.toArray()) ?? []
  const [packId, setPackId] = useState(localStorage.getItem('pack'))
  const [sel, setSel] = useState<{ id: string; inPack: boolean } | null>(null)
  const [edit, setEdit] = useState<Item | 'new' | null>(null)
  const [q, setQ] = useState('')
  const byId = new Map(items.map(i => [i.id, i]))
  const pack = packs.find(p => p.id === packId) ?? packs[0]
  const choose = (id: string) => { setPackId(id); localStorage.setItem('pack', id) }

  const onDrop = async (target: string, payload: string) => {
    const [kind, id] = payload.split(':')
    if (target.startsWith('pack:')) { await addToPack(target.slice(5), id); choose(target.slice(5)) }
    else if (target === 'panel' && pack && kind === 'item') await addToPack(pack.id, id)
    else if (target === 'inv' && pack && kind === 'entry') { await removeFromPack(pack.id, id); setSel(null) }
  }
  const press = (payload: string) => (e: PointerEvent) => longPressDrag(e, payload, onDrop)
  const tap = (id: string, inPack: boolean) => {
    if (wasDragging()) return
    if (sel?.id === id && sel.inPack === inPack && !inPack) setEdit(byId.get(id) ?? null)
    else setSel({ id, inPack })
  }

  const newPack = async () => {
    const name = prompt('Nom du sac (ex. Hiver, Bivouac été)')?.trim()
    if (!name) return
    const id = uid(); await db.packs.add({ id, name, target: 0, entries: [] }); choose(id)
  }
  const hotbarTap = async (p: Pack) => {
    if (sel && !sel.inPack) { await addToPack(p.id, sel.id); setSel(null) } // tap-to-place
    choose(p.id)
  }

  const shown = items.filter(i => !q || `${i.name} ${i.brand} ${i.model}`.toLowerCase().includes(q.toLowerCase()))
  const selItem = sel && byId.get(sel.id)
  const selEntry = sel?.inPack ? pack?.entries.find(e => e.itemId === sel.id) : undefined

  return <>
    {pack ? <PackPanel pack={pack} byId={byId} sel={sel} tap={tap} press={press} choose={choose} /> :
      <div class="panel"><h2>Aucun sac</h2><p class="muted">Crée ton premier sac avec le « + » de la barre du bas, puis ajoute des équipements.</p></div>}

    <div class="panel" data-drop="inv" style={{ marginBottom: '130px' }}>
      <div class="row"><h2 class="grow">Inventaire</h2>
        <input class="grow" placeholder="Rechercher…" value={q} onInput={e => setQ(e.currentTarget.value)} /></div>
      <div class="grid">
        {shown.map(i => <div key={i.id} class={'slot' + (sel?.id === i.id && !sel.inPack ? ' sel' : '')} title={i.name}
          onPointerDown={press('item:' + i.id)} onClick={() => tap(i.id, false)} onContextMenu={e => e.preventDefault()}>
          <Icon id={i.icon ?? i.category} /><span class="lbl">{i.name}</span></div>)}
        <button class="slot add" onClick={() => setEdit('new')} aria-label="Nouvel équipement">+</button>
      </div>
      <p class="muted">Toucher : infos · toucher 2× : modifier · appui long + glisser vers un sac (ou toucher l'objet puis le sac).</p>
    </div>

    <div class="dock" style={{ bottom: 'calc(var(--navb) / var(--ui))' }}>
      {selItem && <div class="tip">
        <Info item={selItem} />
        {selEntry && pack ? <div class="row">
          <button class="btn" onClick={() => db.packs.where('id').equals(pack.id).modify(p => { const e = p.entries.find(e => e.itemId === sel!.id)!; e.qty = Math.max(1, e.qty - 1) })}>−</button>
          <span>×{selEntry.qty}</span>
          <button class="btn" onClick={() => addToPack(pack.id, sel!.id)}>+</button>
          <select style={{ width: 'auto' }} value={selEntry.status} onChange={e => {
            const v = e.currentTarget.value as Status
            db.packs.where('id').equals(pack.id).modify(p => { p.entries.find(e => e.itemId === sel!.id)!.status = v })
          }}>{STATUS.map(([v, l]) => <option value={v}>{l}</option>)}</select>
          <button class="btn danger" onClick={() => { removeFromPack(pack.id, sel!.id); setSel(null) }}>Retirer</button>
        </div> : <div class="row">
          <button class="btn" onClick={() => setEdit(selItem)}>Modifier</button>
          {pack && <button class="btn" onClick={() => addToPack(pack.id, selItem.id)}>→ {pack.name}</button>}
        </div>}
        <button class="btn" style={{ marginTop: '6px' }} onClick={() => setSel(null)}>Fermer</button>
      </div>}
      <div class="hotbar">
        {packs.map(p => <div key={p.id} class={'slot' + (p.id === pack?.id ? ' sel' : '')} data-drop={'pack:' + p.id} onClick={() => hotbarTap(p)}>
          <Icon id={p.icon ?? 'sac'} /><span class="lbl">{p.name}</span></div>)}
        <button class="slot add" onClick={newPack} aria-label="Nouveau sac">+</button>
      </div>
    </div>
    {edit && <ItemForm item={edit === 'new' ? null : edit} onClose={() => { setEdit(null); setSel(null) }} />}
  </>
}

function Info({ item }: { item: Item }) {
  const cat = CATEGORIES[item.category] ?? CATEGORIES.divers
  return <div>
    <b>{item.name}</b> {[item.brand, item.model].filter(Boolean).join(' ')}
    <div>{item.weight} g · {item.volume} L · {cat.label}</div>
    {cat.fields.filter(([k]) => item.specs[k]).map(([k, l]) => <div>{l} : {item.specs[k]}</div>)}
    {item.note && <div class="muted" style={{ color: '#ccc' }}>{item.note}</div>}
  </div>
}

function PackPanel({ pack, byId, sel, tap, press, choose }: {
  pack: Pack; byId: Map<string, Item>; sel: { id: string; inPack: boolean } | null
  tap: (id: string, inPack: boolean) => void; press: (payload: string) => (e: PointerEvent) => void; choose: (id: string) => void
}) {
  const t = totals(pack, byId)
  const ratio = pack.target ? t.total / pack.target : 0
  const rename = () => { const n = prompt('Nouveau nom', pack.name)?.trim(); if (n) db.packs.update(pack.id, { name: n }) }
  const duplicate = async () => {
    const id = uid()
    await db.packs.add({ ...structuredClone(pack), id, name: pack.name + ' (copie)' })
    choose(id)
  }
  const remove = () => confirm(`Supprimer le sac « ${pack.name} » ? (les équipements restent dans l'inventaire)`) && db.packs.delete(pack.id)

  return <div class="panel" data-drop="panel">
    <div class="row"><IconField value={pack.icon} fallback="sac" onPick={icon => db.packs.update(pack.id, { icon })} />
      <h2 class="grow" onClick={rename}>{pack.name}</h2>
      <button class="btn" onClick={duplicate}>Dupliquer</button><button class="btn danger" onClick={remove}>Suppr.</button></div>
    <div class="stats">
      <span><b>Poids total</b></span><b>{kg(t.total)}</b>
      <span>Poids de base (sac, sans conso.)</span><span>{kg(t.base)}</span>
      <span>Porté sur soi</span><span>{kg(t.worn)}</span>
      <span>Consommables</span><span>{kg(t.consumable)}</span>
      <span>Volume utilisé</span><span>{t.volume.toFixed(1)} L{t.capacity ? ` / ${t.capacity} L` : ''}</span>
    </div>
    {t.capacity > 0 && <div class={'bar' + (t.volume > t.capacity ? ' over' : '')}><i style={{ width: Math.min(100, t.volume / t.capacity * 100) + '%' }} /></div>}
    <label class="row">Objectif (poids total, g)
      <input class="grow" type="number" inputMode="numeric" value={pack.target || ''} onChange={e => db.packs.update(pack.id, { target: Number(e.currentTarget.value) || 0 })} /></label>
    {pack.target > 0 && <>
      <div class={'bar' + (ratio > 1 ? ' over' : '')}><i style={{ width: Math.min(100, ratio * 100) + '%' }} /></div>
      <div class="muted">{ratio > 1 ? `${kg(t.total - pack.target)} au-dessus de l'objectif` : `${kg(pack.target - t.total)} sous l'objectif`}</div>
    </>}
    <div class="grid" style={{ marginTop: '8px' }}>
      {pack.entries.map(e => { const i = byId.get(e.itemId); return i && <div key={e.itemId}
        class={`slot ${e.status}` + (sel?.id === e.itemId && sel.inPack ? ' sel' : '')}
        onPointerDown={press('entry:' + e.itemId)} onClick={() => tap(e.itemId, true)} onContextMenu={ev => ev.preventDefault()}>
        <Icon id={i.icon ?? i.category} />{e.qty > 1 && <span class="qty">{e.qty}</span>}</div> })}
    </div>
    <p class="muted">Bleu : porté · vert : consommable. Glisse un objet du sac vers l'inventaire pour le retirer.</p>
  </div>
}
