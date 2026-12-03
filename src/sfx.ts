import { getSettings } from './settings.ts'

// Original 8-bit sound effects synthesised on the fly (square waves): no audio files, works offline.
const SOUNDS: Record<string, [freq: number, dur: number][]> = {
  click: [[660, .035]],
  pop: [[523, .05], [880, .08]],
  ok: [[523, .07], [659, .07], [784, .13]],
  start: [[392, .08], [523, .08], [784, .15]],
  stop: [[784, .08], [523, .08], [392, .17]],
  alert: [[220, .12], [0, .06], [220, .14]],
  drop: [[330, .05], [247, .09]],
}
let ctx: AudioContext | undefined

export function sfx(name: keyof typeof SOUNDS) {
  const { sound, volume } = getSettings()
  if (!sound || volume <= 0) return
  try {
    ctx ??= new AudioContext()
    if (ctx.state === 'suspended') ctx.resume()
    let t = ctx.currentTime
    for (const [f, d] of SOUNDS[name]) {
      if (f) {
        const o = ctx.createOscillator(), g = ctx.createGain()
        o.type = 'square'; o.frequency.value = f
        g.gain.setValueAtTime(volume * 0.12, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d)
        o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + d)
      }
      t += d
    }
  } catch { /* no audio on this device: stay silent */ }
}

// A short click on every button tap.
document.addEventListener('click', e => { if ((e.target as Element | null)?.closest?.('button, .btn, .slot')) sfx('click') }, true)
