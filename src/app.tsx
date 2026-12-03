import { useState } from 'preact/hooks'
import { Inventory } from './Inventory.tsx'
import { Hikes } from './Hikes.tsx'
import { Notes } from './Notes.tsx'
import { MapView } from './MapView.tsx'
import { Data } from './Data.tsx'
import { Px } from './IconPicker.tsx'
import './tracking.ts' // starts the recent trail and resumes an unfinished recording
import './sfx.ts'
import { setSettings, useSettings } from './settings.ts'

const TABS = [['inv', 'sac', 'Sacs'], ['hikes', 'chaussures', 'Randos'], ['notes', 'livre', 'Notes'], ['map', 'carte', 'Carte'], ['data', 'reglages', 'Réglages']] as const
type Tab = typeof TABS[number][0]

export function App() {
  const [tab, setTab] = useState<Tab>(() => (localStorage.getItem('tab') as Tab) || 'inv')
  const [mapHike, setMapHike] = useState<string>()
  const go = (t: Tab) => { setTab(t); localStorage.setItem('tab', t) }
  const { nav } = useSettings()
  return <>
    {tab === 'inv' && <Inventory />}
    {tab === 'hikes' && <Hikes showOnMap={id => { setMapHike(id); go('map') }} />}
    {tab === 'notes' && <Notes />}
    {tab === 'map' && <MapView hikeId={mapHike} />}
    {tab === 'data' && <Data />}
    {nav ? <nav class="tabs dock">{TABS.map(([k, ic, l]) => <button class={tab === k ? 'on' : ''} onClick={() => go(k)}><Px id={ic} /> {l}</button>)}
      <button aria-label="Masquer les onglets" onClick={() => setSettings({ nav: false })}>▾</button></nav>
      : <button class="btn navshow" aria-label="Afficher les onglets" onClick={() => setSettings({ nav: true })}>▴ Onglets</button>}
  </>
}
