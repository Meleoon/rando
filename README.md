# Rando — sacs, notes et carte IGN hors connexion

Web app installable (PWA) : sacs par conditions, inventaire en grille pixel, notes, randos, carte Plan IGN v2 téléchargeable, lever/coucher du soleil. Tout est stocké sur le téléphone (IndexedDB).

## Développer (Windows)
```
npm install
npm run dev        # http://localhost:5173
npm test           # tests de la logique (totaux, CSV, tuiles, GPX, icônes)
npm run build && npm run preview   # version hors ligne réelle (service worker)
```

## Publier gratuitement (GitHub Pages)
1. Créer un dépôt GitHub et y pousser ce dossier (branche `main`).
2. Dans le dépôt : Settings → Pages → Source : **GitHub Actions**.
3. Chaque push publie l'app sur `https://<compte>.github.io/<depot>/`.

## Installer sur Android
Ouvrir l'adresse dans Chrome → menu ⋮ → **Ajouter à l'écran d'accueil / Installer l'application**.
Puis : ouvrir l'onglet Carte avec du réseau, cadrer la zone, « ⬇ Zone ». Ensuite mode avion pour vérifier.

## Catalogue de codes-barres (partagé via ce dépôt)
Le fichier `src/catalogue.json` est livré dans l'app et consultable hors ligne. Pour ajouter des produits :
```
node scripts/catalogue.ts 0040818066478 3608439581571
```
Le script interroge Open Products Facts puis UPCitemdb (offre gratuite : 100 requêtes/jour, une toutes les 10 s). Corrige ensuite à la main dans `src/catalogue.json` le poids réel et les caractéristiques (`"specs": { "rValue": "4.5" }`, voir les clés dans `CATEGORIES` de `src/logic.ts`), puis `npm test` et push : l'app de ton ami se met à jour toute seule.

Dans l'app, un scan cherche : 1) ses propres équipements, 2) ce catalogue, 3) Open Products Facts (si réseau). Sinon la fiche se remplit à la main et est retrouvée au scan suivant.

## Ce qui demande du réseau
Télécharger une zone de carte, afficher une zone non téléchargée, recevoir une mise à jour de l'app (et le catalogue), chercher un code-barres inconnu sur Open Products Facts. Tout le reste fonctionne hors ligne.

## Code
- `src/logic.ts` : logique pure (types, catégories, totaux, CSV LighterPack, tuiles, GPX) — réutilisable pour une future app native.
- `src/db.ts` : base locale Dexie, export/import.
- `src/icons.ts` : icônes pixel art originales (12×12). `node scripts/make-icons.ts` régénère les icônes PNG de l'app.
- Carte : Plan IGN v2 (Géoplateforme, sans clé), zooms 8 à 16 stockés ; © IGN.
