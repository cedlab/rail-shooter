# 🤖 ROBO STRIKE — Opération Ferraille

Rail shooter arcade à la première personne, esprit *Virtua Cop / Time Crisis*, en **Three.js**, 100 % statique (aucun serveur), pensé d'abord pour **iPhone en paysage** et jouable sur PC.

La caméra suit un parcours et s'arrête dans des zones de combat. **4 missions**, au choix depuis le menu :

| # | Mission | Décor | Boss |
|---|---|---|---|
| 1 | Opération Ferraille | entrepôt → ruelle → toit | TITAN-90 |
| 2 | Cargaison fantôme | docks de nuit : conteneurs, grues, cargo, terminal | LÉVIATHAN-7 (surgit de l'eau) |
| 3 | Chaîne de montage | usine : tapis roulants, fonderie, presses | FORGE-01 (surgit de la lave) |
| 4 | Assaut final | sommet de la tour Robocorp à l'aube | OMEGA-99 |

**5 armes**, toutes disponibles dès le départ (barre en bas de l'écran, touches 1 à 5, molette ou Tab) :

| Arme | Chargeur | Particularité |
|---|---|---|
| 🔫 Blaster | 12 | précis, polyvalent |
| ⚡ Sulfateuse | 40 | tire très vite, moins précise |
| 💥 Fusil à pompe | 6 | 9 plombs en cône, dévastateur de près |
| 🎯 Sniper | 5 | lunette ×4, un tir détruit tout, traverse jusqu'à 3 ennemis |
| 🚀 Lance-roquettes | 3 | roquette explosive (dégâts de zone, idéale contre les boss) |

Les caractéristiques sont dans `public/js/weapons.js` (fichier de données, facile à équilibrer).

Chaque boss a plusieurs points faibles (deux canons, un lance-missiles, puis le noyau). Ennemis : robots, robots lourds, tireurs d'élite (verts, tirent plus vite), drones ; otages à épargner.

## Jouer

- **En ligne** : `https://<utilisateur>.github.io/<dépôt>/` une fois GitHub Pages activé (voir plus bas).
- **En local** : `npm run serve` puis ouvrir <http://localhost:8080> (un simple serveur statique suffit ; ouvrir le fichier directement en `file://` ne marche pas à cause des modules ES).

### Commandes

| | Mobile (paysage) | PC |
|---|---|---|
| Tirer à un endroit | **toucher le robot** (maintenir = rafale, aimantation vers la cible la plus proche) | — |
| Viser | glisser n'importe où, pouce gauche ou droit (ou sur un bouton FEU) | souris (pointer lock) |
| Tirer au viseur | boutons **FEU** à droite et à gauche (maintenir = rafale) | clic gauche |
| Viser (zoom) | **VISER** | clic droit |
| Recharger | **RECH.** | R |
| Changer d'arme | barre des armes (en bas) | 1 à 5, molette, Tab |
| Grenade (3/niveau) | **GREN.** | G |
| Couvert | maintenir **COUVERT** (pouce gauche) | Espace / Ctrl |
| Pause | ⏸ | Échap |

Réglages : toucher pour tirer, bouton FEU gauche, sensibilité, aide à la visée, tir auto, rechargement auto, inversion Y, taille/opacité/**position des boutons** (éditeur glisser-déposer), volumes, qualité.

### Règles
Chargeur de 12 balles, 5 vies. Un cercle se resserre autour d'un robot avant qu'il tire : abats-le avant, ou mets-toi à couvert (aucun dégât, rechargement auto, mais pas de tir). Ne touche pas les otages. Score : points faibles, rapidité, combos, bonus de temps par zone, précision et vies restantes. Les meilleurs scores sont stockés en local (`localStorage`).

## iPhone : installation plein écran
Ouvrir le jeu dans Safari → **Partager** → **Sur l'écran d'accueil**. Le jeu se lance alors en plein écran (PWA, hors ligne possible grâce au service worker).

## Structure

```
public/                 ← site publié tel quel sur GitHub Pages
  index.html            écrans, HUD, boutons tactiles
  css/style.css         style arcade 90s, safe-areas, message portrait
  js/main.js            boucle, menus, réglages, résolution dynamique
  js/game.js            caméra sur rail, zones, vagues, tir, score
  js/world.js           kit de décor (caisses, portes, rayonnages, toits…)
  js/entities.js        robots, drones, otages, bonus, barils, missiles
  js/boss.js            TITAN-90 et ses points faibles
  js/levels/level*.js   ★ DONNÉES des niveaux (décor + parcours + vagues + boss)
  js/audio.js           sons et musiques synthétisés (Web Audio API)
  vendor/               three.js r187 (MIT), embarqué
tests/validate-levels.mjs  vérification statique des niveaux (sans navigateur)
tests/smoke.mjs         test de bout en bout Playwright (interface + niveau 1 joué par un bot)
tests/levels.mjs        les 4 niveaux joués par le bot
tests/weapons.mjs       les 5 armes (sélection tactile, tir, lunette)
```

### Ajouter un niveau
1. Copier un fichier de `public/js/levels/` (le format est documenté en tête de `level1.js` ; `level2.js` à `level4.js` montrent comment générer du décor avec de petites fonctions).
2. Décrire le décor (`scenery`) avec les pièces du kit et les `zones` : trajet de la caméra (`via`, `pos`, `look`), cône de visée, vagues d'ennemis (`popup`, `step`, `walk`, `drop`, `fly`), otages, bonus, boss.
3. L'ajouter dans `public/js/levels/index.js`.
4. Lancer `npm run validate` : vérifie que chaque ennemi, bonus et boss est atteignable dans le cône de visée de sa zone.
5. Lister le nouveau fichier dans `public/sw.js` et incrémenter `CACHE`.

## Tests

```bash
npm install
npx playwright install chromium webkit
npm run serve &
BROWSER=webkit node tests/smoke.mjs     # ou BROWSER=chromium
```

Le test émule un iPhone 13 en paysage : chargement, message portrait, INSERT COIN, multitouch (viser + tirer à deux doigts), couvert, pause, partie complète jouée par un bot jusqu'au boss, écran de résultats et saisie du record, puis les commandes clavier PC. Il tourne aussi dans GitHub Actions (WebKit + Chromium), captures d'écran en artefacts.

## Crédits
Tout le contenu (modèles, textures, sons, musique) est généré par le code. three.js © mrdoob et contributeurs, licence MIT.
