import { useEffect, useState } from 'preact/hooks'
import { Px } from './IconPicker.tsx'
import { db, download, exportAll, importAll, uid } from './db.ts'
import { parseLighterPack, STARTER } from './logic.ts'

export function Data() {
  const [info, setInfo] = useState('')
  const refresh = async () => {
    const est = await navigator.storage?.estimate?.()
    const persisted = await navigator.storage?.persisted?.()
    setInfo(`${est?.usage ? (est.usage / 1e6).toFixed(0) : '?'} Mo utilisés · stockage ${persisted ? 'protégé' : 'non protégé (installe l\'app sur l\'écran d\'accueil)'}`)
  }
  useEffect(() => { refresh() }, [])

  const doExport = async () => download(`rando-sauvegarde-${new Date().toLocaleDateString('sv')}.json`, await exportAll())
  const doImport = async (file?: File) => {
    if (!file || !confirm('Remplacer TOUTES les données actuelles (équipements, sacs, notes, randos) par cette sauvegarde ?')) return
    try { await importAll(await file.text()); alert('Sauvegarde restaurée') } catch (e) { alert('Import impossible : ' + (e as Error).message) }
  }
  const doCsv = async (file?: File) => {
    if (!file) return
    try {
      const { items, entries } = parseLighterPack(await file.text(), uid)
      await db.transaction('rw', db.items, db.packs, async () => {
        await db.items.bulkAdd(items)
        await db.packs.add({ id: uid(), name: file.name.replace(/\.csv$/i, ''), target: 0, entries })
      })
      alert(`${items.length} équipements importés dans un nouveau sac`)
    } catch (e) { alert('Import CSV impossible : ' + (e as Error).message) }
  }
  const starter = async () => {
    if (!confirm(`Ajouter ${STARTER.length} équipements génériques (valeurs typiques) à l'inventaire ?`)) return
    await db.items.bulkAdd(STARTER.map(i => ({ ...i, id: uid() })))
  }

  return <>
    <div class="panel">
      <h2>Sauvegarde</h2>
      <p class="muted">Tout est stocké uniquement sur ce téléphone. Exporte régulièrement un fichier de sauvegarde (il contient les photos, pas les cartes).</p>
      <div class="row">
        <button class="btn" onClick={doExport}><Px id="flecheBas" /> Exporter</button>
        <label class="btn"><Px id="flecheHaut" /> Restaurer<input type="file" accept=".json,application/json" hidden onChange={e => doImport(e.currentTarget.files?.[0])} /></label>
      </div>
      <p class="muted">{info}</p>
    </div>
    <div class="panel">
      <h2>Importer des équipements</h2>
      <p class="muted">CSV au format LighterPack (Item Name, Category, desc, qty, weight, unit, …). Crée les équipements et un sac.</p>
      <div class="row">
        <label class="btn">Importer un CSV<input type="file" accept=".csv,text/csv" hidden onChange={e => doCsv(e.currentTarget.files?.[0])} /></label>
        <button class="btn" onClick={starter}>Catalogue de départ</button>
      </div>
    </div>
    <div class="panel">
      <h2>Hors connexion</h2>
      <p class="muted">Fonctionne sans réseau : sacs, équipements, notes, randos, soleil, GPS, cartes déjà téléchargées.<br />
        Nécessite internet : télécharger une zone de carte, voir une carte non téléchargée, la mise à jour de l'app.</p>
      <p class="muted">Carte : Plan IGN v2 © IGN, Géoplateforme.</p>
    </div>
  </>
}
