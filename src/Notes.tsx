import { useState } from 'preact/hooks'
import { db, uid, useLive } from './db.ts'
import type { Note } from './logic.ts'

export function Notes({ hikeId }: { hikeId?: string }) {
  const notes = useLive(() => db.notes.orderBy('updatedAt').reverse().toArray()) ?? []
  const packs = useLive(() => db.packs.toArray()) ?? []
  const hikes = useLive(() => db.hikes.toArray()) ?? []
  const [q, setQ] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const note = notes.find(n => n.id === open)

  if (note) return <NoteEdit note={note} packs={packs} hikes={hikes} onBack={() => setOpen(null)} />

  const attach = (n: Note) => packs.find(p => p.id === n.packId)?.name ?? hikes.find(h => h.id === n.hikeId)?.name ?? 'Globale'
  const shown = notes.filter(n => (!hikeId || n.hikeId === hikeId) && (!q || (n.title + ' ' + n.body).toLowerCase().includes(q.toLowerCase())))
  const create = async () => {
    const id = uid()
    await db.notes.add({ id, title: '', body: '', hikeId, updatedAt: Date.now() }); setOpen(id)
  }
  return <div class="panel">
    <div class="row"><h2 class="grow">Notes</h2><button class="btn" onClick={create}>+ Note</button></div>
    {!hikeId && <input placeholder="Rechercher dans les notes…" value={q} onInput={e => setQ(e.currentTarget.value)} />}
    <div class="list" style={{ marginTop: '8px' }}>
      {shown.map(n => <button class="btn" onClick={() => setOpen(n.id)}>
        <b>{n.title || '(sans titre)'}</b> <span class="muted">· {attach(n)} · {new Date(n.updatedAt).toLocaleDateString('fr-FR')}</span>
        <div class="muted">{n.body.slice(0, 80)}</div></button>)}
      {!shown.length && <p class="muted">Aucune note.</p>}
    </div>
  </div>
}

function NoteEdit({ note, packs, hikes, onBack }: { note: Note; packs: { id: string; name: string }[]; hikes: { id: string; name: string }[]; onBack: () => void }) {
  // Autosave on every keystroke: IndexedDB writes are cheap and nothing is lost if the app is killed.
  const save = (patch: Partial<Note>) => db.notes.update(note.id, { ...patch, updatedAt: Date.now() })
  const link = note.packId ? 'p:' + note.packId : note.hikeId ? 'h:' + note.hikeId : ''
  return <div class="panel">
    <div class="row"><button class="btn" onClick={onBack}>← Notes</button><span class="grow muted">Sauvegarde automatique</span>
      <button class="btn danger" onClick={async () => { if (confirm('Supprimer cette note ?')) { await db.notes.delete(note.id); onBack() } }}>Suppr.</button></div>
    <label class="f">Titre<input defaultValue={note.title} onInput={e => save({ title: e.currentTarget.value })} /></label>
    <label class="f">Rattachée à<select value={link} onChange={e => {
      const v = e.currentTarget.value
      save({ packId: v.startsWith('p:') ? v.slice(2) : undefined, hikeId: v.startsWith('h:') ? v.slice(2) : undefined })
    }}>
      <option value="">Globale</option>
      {packs.map(p => <option value={'p:' + p.id}>Sac : {p.name}</option>)}
      {hikes.map(h => <option value={'h:' + h.id}>Rando : {h.name}</option>)}
    </select></label>
    <textarea defaultValue={note.body} onInput={e => save({ body: e.currentTarget.value })} />
  </div>
}
