import { useState } from 'preact/hooks'
import { Inventory } from './Inventory.tsx'
import { Hikes } from './Hikes.tsx'
import { Notes } from './Notes.tsx'
import { MapView } from './MapView.tsx'
import { Data } from './Data.tsx'

const TABS = [['inv', '🎒 Sacs'], ['hikes', '🥾 Randos'], ['notes', '📝 Notes'], ['map', '🗺 Carte'], ['data', '💾 Données']] as const
type Tab = typeof TABS[number][0]

export function App() {
  const [tab, setTab] = useState<Tab>(() => (localStorage.getItem('tab') as Tab) || 'inv')
  const [mapHike, setMapHike] = useState<string>()
  const go = (t: Tab) => { setTab(t); localStorage.setItem('tab', t) }
  return <>
    {tab === 'inv' && <Inventory />}
    {tab === 'hikes' && <Hikes showOnMap={id => { setMapHike(id); go('map') }} />}
    {tab === 'notes' && <Notes />}
    {tab === 'map' && <MapView hikeId={mapHike} />}
    {tab === 'data' && <Data />}
    <nav class="tabs dock">{TABS.map(([k, l]) => <button class={tab === k ? 'on' : ''} onClick={() => go(k)}>{l}</button>)}</nav>
  </>
}
