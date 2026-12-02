# Plan : scan de code-barres et base d'équipements

Statut : **réalisé le 3 décembre 2026**, avec un changement par rapport à la proposition ci-dessous :
l'app reste sur le seul téléphone de ton ami, sans service tiers. Donc **pas de relais Cloudflare** ni d'export de catalogue entre téléphones.
UPCitemdb est interrogé **depuis le poste du développeur** par `scripts/catalogue.ts`, et les résultats sont stockés dans `src/catalogue.json`,
livré avec l'app (hors ligne). Conditions UPCitemdb lues : offre gratuite sans clé ni attribution, 100 requêtes/jour, 1 toutes les 10 s ;
rien sur le cache, ni pour ni contre.

Vérifications initiales faites le 2 décembre 2026.

## 1. Où le scan s'intègre dans le code existant

| Élément | Fichier | Ce qu'il faut changer |
|---|---|---|
| Modèle d'équipement `Item` (nom, marque, modèle, catégorie, poids en g, volume en L, `specs` par catégorie, note, lien, photo) | `src/logic.ts` | Ajouter un champ facultatif `barcode` |
| Base locale IndexedDB (Dexie), table `items` | `src/db.ts` | Passer en `version(2)` avec un index `barcode`. Migration sans perte : les fiches existantes restent telles quelles |
| Formulaire d'ajout/modification | `src/ItemForm.tsx` | Bouton « Scanner », champ « Code-barres », préremplissage |
| Saisie assistée déjà présente | `src/ItemForm.tsx` | Suggestions marque/modèle et recopie d'une fiche existante : on la garde |
| Sauvegarde / restauration | `src/db.ts` | Rien : `barcode` est un champ de l'équipement, il part déjà dans l'export JSON |
| Import CSV LighterPack | `src/logic.ts` | Rien |
| Hors ligne (service worker généré par vite-plugin-pwa) | `vite.config.ts` | Ajouter le fichier `.wasm` du lecteur de codes-barres au cache, pour que le scan marche sans réseau |

Il n'y a **pas de second système d'équipements** : une fiche scannée est un `Item` comme les autres. La « bibliothèque locale » est simplement la table `items`, déjà hors ligne.

## 2. Sources de données : ce que j'ai réellement testé

Tests faits en ligne de commande, avec un vrai code : matelas Therm-a-Rest NeoAir XLite Regular, EAN `0040818066478`.

| Source | a) Contenu pour l'outdoor | b) Couverture des marques de rando | c) Coût, limites, licence | d) Utilisable depuis l'app web |
|---|---|---|---|---|
| **Open Products Facts** (base ouverte, cousine d'Open Food Facts) | Nom, marque, « quantité », catégories. **Aucun champ poids réel, volume ou R-value.** | **Quasi nulle.** 51 547 produits en tout. Therm-a-Rest introuvable, MSR : 0, Sea to Summit : 0, Quechua : 1, Osprey : 1 | Gratuit, licence ouverte ODbL (attribution, partage à l'identique). Usage raisonnable demandé | **Oui, directement** : accès autorisé depuis n'importe quel site, sans clé |
| **UPCitemdb** | Titre, marque, catégorie, dimensions, **un poids** (« 0.8 Pounds » ≈ 363 g pour le XLite, probablement le poids d'expédition : à vérifier par l'utilisateur), images. **Pas de R-value.** Son champ « model » est une référence de magasin, inutilisable | **Bonne sur les marques US vendues en magasin** : 170 résultats « thermarest neoair ». Marques européennes non testées | Gratuit sans inscription : **100 requêtes/jour par adresse IP**. Payant à partir de 99 $/mois. Conditions de réutilisation et de mise en cache **pas encore lues** | **Pas directement** : le serveur n'autorise les appels que depuis upcitemdb.com. Il faut un **petit relais** (voir §4) |
| Go-UPC, Barcode Lookup, EAN-Search | Non testés | Non testés | Payants (tarifs pas publiés ou non trouvés) | Clé secrète, donc relais obligatoire. **Écartés** : aucun service payant sans ton accord |
| Sites de fabricants et de distributeurs (Therm-a-Rest, Decathlon, REI…) | Les meilleures données (R-value, poids réel) | — | Pas d'API publique. Récupérer automatiquement leurs pages est souvent interdit par leurs conditions et casse à chaque refonte | **Écartés.** Le champ « Lien fiche produit » existe déjà pour s'y référer |
| Bases communautaires outdoor (LighterPack…) | Listes de matériel avec poids réels | Bonne, mais sans code-barres | Pas d'API | Déjà couvert par l'**import CSV LighterPack** existant |

**Verdict.** Aucune base gratuite ne donne la R-value, et le poids reçu est au mieux approximatif. Un code-barres sert surtout à **retrouver une fiche** et à **préremplir la marque et le nom**. Les vraies données (poids réel, R-value, températures) viendront de ta saisie, faite **une seule fois** puis retrouvée à chaque scan et partageable avec ton ami.

## 3. Scan par la caméra

- **Chrome sur Android** (le téléphone de ton ami) : la détection de codes-barres est intégrée au navigateur.
- **Safari sur iPhone** : non disponible par défaut, et l'option expérimentale ne marche plus depuis iOS 18.
- **Solution** : la bibliothèque `barcode-detector` (licence MIT, moteur ZXing compilé en WebAssembly). Elle utilise la détection du navigateur quand elle existe, sinon son propre moteur.
- **Piège vérifié** : par défaut, elle télécharge son moteur (`.wasm`) depuis un serveur externe (jsDelivr). Je l'inclurai dans l'app et dans le cache du service worker. Le scan marchera donc **hors ligne**, sans dépendre de ce serveur.
- **Caméra** : la caméra arrière est demandée seulement au clic sur « Scanner ». Le navigateur affiche sa propre demande de permission, et le site est en HTTPS (obligatoire pour la caméra).

Cas difficiles :

| Cas | Réponse prévue |
|---|---|
| Mauvaise lumière | Bouton lampe torche, si le téléphone le permet (Chrome Android oui, iPhone non) |
| Code abîmé, ou rien de lu après 15 s | Message d'aide et proposition des deux solutions de secours ci-dessous |
| Caméra refusée ou absente | Explication pour réautoriser la caméra, et saisie manuelle |
| Solution de secours 1 | **Prendre une photo** du code (appareil photo natif, mise au point et flash) puis la décoder |
| Solution de secours 2 | **Saisie manuelle** des chiffres, avec vérification de la clé de contrôle EAN/UPC |

## 4. Stratégie proposée (la plus simple qui donne des données utilisables)

Ordre de recherche après un scan :
1. **Bibliothèque locale** : si un équipement a déjà ce code-barres, on l'ouvre. Ça marche hors ligne.
2. **Open Products Facts**, en direct : gratuit, mais rarement trouvé.
3. **UPCitemdb**, via un relais gratuit, **seulement si tu le valides** :
   - un Cloudflare Worker (offre gratuite, compte Cloudflare à créer par toi), d'une vingtaine de lignes ;
   - aucun secret : l'offre gratuite d'UPCitemdb n'a pas de clé ;
   - la limite de 100 requêtes/jour serait partagée entre tous les utilisateurs du relais, ce qui suffit pour deux personnes ;
   - je lirai les conditions d'utilisation d'UPCitemdb avant de coder cette partie.
4. **Introuvable** : formulaire vide, avec le code-barres déjà rempli. Une fois enregistrée, la fiche est retrouvée au scan suivant.

Le résultat trouvé en ligne **préremplit seulement** le formulaire : rien n'est enregistré sans « Enregistrer ». Le poids importé est signalé « à vérifier ». Hors ligne, les étapes 2 et 3 sont sautées et un message l'indique.

**Plan B (déjà en partie présent)**
- suggestions marque/modèle ;
- import CSV LighterPack ;
- **nouveau : export/import du catalogue seul** (sans sacs ni notes), fusionné par code-barres, pour échanger le catalogue avec ton ami par fichier (WhatsApp, e-mail, cloud).

## 5. Questions (avec ma réponse par défaut)

1. **Sources** : Open Products Facts tout de suite, puis UPCitemdb via le relais Cloudflare **si tu acceptes de créer un compte Cloudflare gratuit**. Sinon, local et Open Products Facts uniquement.
2. **Partage du catalogue avec ton ami** : par fichier (export/import du catalogue), sans service en ligne ni compte.
3. **Produits de test** : 3 à 5 vrais articles que vous avez sous la main, avec leur code-barres (un matelas, un sac de couchage, une frontale, un réchaud, un vêtement). Marques testées par défaut : Therm-a-Rest, Decathlon/Quechua/Forclaz, MSR, Petzl.
4. **Clé d'API ou serveur** : pas de clé. Un relais seulement pour UPCitemdb (Cloudflare Workers, gratuit). Tout le reste se passe dans le navigateur.
5. **Questions repérées dans le code existant :**
   - **Doublons** : si le code scanné existe déjà, j'ouvre la fiche existante (le sac garde sa quantité). Je ne crée pas de doublon.
   - **Tailles et coloris** : chacun a son propre code-barres (Regular et Large sont deux fiches).
   - **Volume** : UPCitemdb donne les dimensions du produit déplié (matelas gonflé). Je ne les convertis **pas** en volume rangé.
   - **Modèle** : rempli à partir du titre trouvé, pas du « model » d'UPCitemdb (une référence de magasin).
   - **Où placer le bouton** : seulement dans le formulaire d'équipement, et en plus un raccourci « Scanner » à côté du « + » de l'inventaire ?

## 6. Étapes (après ton feu vert)

1. **Modèle** : champ `barcode`, base locale en version 2, recherche locale par code. Tests : migration, et import d'une ancienne sauvegarde sans code-barres.
2. **Scanner** : composant caméra, moteur `.wasm` inclus et mis en cache, lampe, photo de secours, saisie manuelle avec clé de contrôle. Tests : clé EAN/UPC, décodage d'une image de code-barres.
3. **Recherche en ligne** : Open Products Facts, puis préremplissage. Tests sur les réponses réelles enregistrées ci-dessus.
4. *(Si validé)* **Relais Cloudflare + UPCitemdb** : lecture des conditions d'utilisation, puis conversion du poids (livres et onces vers grammes) marqué « à vérifier ».
5. **Export/import du catalogue seul**, fusionné par code-barres.
6. **Vérification** : tous les tests existants, l'app en mode hors ligne dans le navigateur, puis **un vrai scan sur le téléphone de ton ami**. Je ne peux pas faire ce dernier test moi-même.

Sources consultées : [caniuse – BarcodeDetector](https://caniuse.com/mdn-api_barcodedetector), [WebKit bug 281848](https://bugs.webkit.org/show_bug.cgi?id=281848), [Forum Apple – Shape Detection Safari 18](https://developer.apple.com/forums/thread/767761), [barcode-detector (README)](https://github.com/Sec-ant/barcode-detector), [UPCitemdb – plans](https://www.upcitemdb.com/wp/docs/main/development/plan/), [UPCitemdb API](https://upcitemdb.com/api), [G2 – Go-UPC](https://www.g2.com/products/go-upc-barcode-api/pricing), [G2 – Barcode Lookup](https://www.g2.com/products/barcode-lookup-api/pricing).
