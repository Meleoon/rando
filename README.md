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

## Ce qui demande du réseau
Télécharger une zone de carte, afficher une zone non téléchargée, recevoir une mise à jour de l'app. Tout le reste fonctionne hors ligne.

## Code
- `src/logic.ts` : logique pure (types, catégories, totaux, CSV LighterPack, tuiles, GPX) — réutilisable pour une future app native.
- `src/db.ts` : base locale Dexie, export/import.
- `src/icons.ts` : icônes pixel art originales (12×12). `node scripts/make-icons.ts` régénère les icônes PNG de l'app.
- Carte : Plan IGN v2 (Géoplateforme, sans clé), zooms 8 à 16 stockés ; © IGN.
