import { sfx } from './sfx.ts'
// Touch drag & drop: long-press (300 ms) lifts the slot, release over a [data-drop] element drops it.
// Plain pointer events because HTML5 drag & drop is unreliable on mobile.
let dragging = false
export const wasDragging = () => dragging

export function longPressDrag(e: PointerEvent, payload: string, onDrop: (target: string, payload: string) => void) {
  const el = e.currentTarget as HTMLElement
  const x0 = e.clientX, y0 = e.clientY
  let x = x0, y = y0, ghost: HTMLElement | null = null, over: Element | null = null
  dragging = false
  const target = () => (document.elementFromPoint(x, y) as HTMLElement | null)?.closest<HTMLElement>('[data-drop]') ?? null
  const place = () => {
    if (!ghost) return
    ghost.style.left = x - 32 + 'px'; ghost.style.top = y - 48 + 'px'
    const t = target()
    if (t !== over) { over?.classList.remove('over'); t?.classList.add('over'); over = t }
  }
  const timer = setTimeout(() => {
    ghost = el.cloneNode(true) as HTMLElement
    ghost.classList.add('ghost'); document.body.append(ghost); dragging = true
    navigator.vibrate?.(15); place()
  }, 300)
  const move = (ev: PointerEvent) => {
    x = ev.clientX; y = ev.clientY
    if (!ghost && Math.hypot(x - x0, y - y0) > 10) end() // user is scrolling
    else place()
  }
  const block = (ev: TouchEvent) => { if (ghost) ev.preventDefault() } // stop page scroll while dragging
  const up = () => {
    const t = ghost && target()
    end()
    if (t) { onDrop(t.dataset.drop!, payload); sfx('drop') }
    setTimeout(() => { dragging = false }) // swallow the click that follows the drop
  }
  function end() {
    clearTimeout(timer); ghost?.remove(); ghost = null; over?.classList.remove('over')
    removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', end)
    removeEventListener('touchmove', block)
  }
  addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', end)
  addEventListener('touchmove', block, { passive: false })
}
