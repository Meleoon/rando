import { useEffect, useState } from 'preact/hooks'

// User preferences, kept on the phone. Applied as CSS variables: --ui (interface size), --navb (tab bar height).
export type Settings = { ui: number; sound: boolean; volume: number; nav: boolean }
const DEF: Settings = { ui: 1, sound: true, volume: 0.5, nav: true }
let settings: Settings = (() => { try { return { ...DEF, ...JSON.parse(localStorage.getItem('settings') ?? '{}') } } catch { return DEF } })()
const subs = new Set<(s: Settings) => void>()

function apply() {
  const r = document.documentElement.style
  r.setProperty('--ui', String(settings.ui)); r.setProperty('--navb', settings.nav ? '52px' : '0px')
}
apply()

export const getSettings = () => settings
export function setSettings(p: Partial<Settings>) {
  settings = { ...settings, ...p }
  localStorage.setItem('settings', JSON.stringify(settings)); apply()
  subs.forEach(f => f(settings))
}
export function useSettings() {
  const [s, setS] = useState(settings)
  useEffect(() => { subs.add(setS); return () => { subs.delete(setS) } }, [])
  return s
}
