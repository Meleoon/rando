import { useState } from 'preact/hooks'
import { ICON_GROUPS, iconSvg } from './icons.ts'

export const Icon = ({ id }: { id: string }) => <span class="ic" dangerouslySetInnerHTML={{ __html: iconSvg(id) }} />
/** Pixel icon inline with text, in place of emojis (decorative: the text next to it carries the meaning). */
export const Px = ({ id, rot }: { id: string; rot?: number }) =>
  <span class="px" aria-hidden="true" style={rot ? { transform: `rotate(${rot}deg)` } : undefined} dangerouslySetInnerHTML={{ __html: iconSvg(id) }} />

// A slot showing the current icon; tapping it opens the full choice. `auto` = label of the "no choice" option.
export function IconField({ value, fallback, auto, onPick }: { value?: string; fallback: string; auto?: string; onPick: (id?: string) => void }) {
  const [open, setOpen] = useState(false)
  const pick = (id?: string) => { onPick(id); setOpen(false) }
  return <>
    <button type="button" class="slot" style={{ width: '64px', flex: '0 0 64px' }} aria-label="Choisir l'icône" onClick={() => setOpen(true)}>
      <Icon id={value ?? fallback} /></button>
    {open && <div class="modal"><div class="panel">
      <div class="row"><h2 class="grow">Choisir une icône</h2><button class="btn" onClick={() => setOpen(false)}>Fermer</button></div>
      {auto && <button class={'btn' + (!value ? ' on' : '')} onClick={() => pick(undefined)}>{auto}</button>}
      {ICON_GROUPS.map(([title, list]) => <>
        <h3 style={{ margin: '12px 0 4px' }}>{title}</h3>
        <div class="grid">{list.map(([id, label]) =>
          <button type="button" class={'slot' + (id === value ? ' sel' : '')} title={label} aria-label={label} onClick={() => pick(id)}><Icon id={id} /></button>)}</div>
      </>)}
    </div></div>}
  </>
}
