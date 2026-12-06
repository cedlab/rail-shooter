// =====================================================================
//  NIVEAU 1 — « OPÉRATION FERRAILLE » : entrepôt → ruelle → toit + boss
// =====================================================================
//  Fichier de DONNÉES : pour créer un niveau, copier ce fichier, modifier
//  le décor (`scenery`) et le parcours (`zones`), puis l'ajouter dans
//  levels/index.js.
//
//  Repère : mètres, Y vers le haut. La caméra regarde vers -Z au départ.
//
//  scenery : liste d'éléments { k: '<type>', ...paramètres } construits par
//            js/world.js (méthodes b_<type>). Types : block, box, crate,
//            barrel, pillar, lamp, pool, railing, catwalk, shelf, door,
//            rollerDoor, dumpster, window(s), balcony, lift, stairs,
//            platform, ac, tank, antenna, sign, neon, helipad, forklift,
//            pipe, trash, sky, ground, skyline.
//
//  zones : étapes du parcours. La caméra se déplace (via → pos) en
//          `moveTime` secondes, puis le combat commence.
//    look   : point regardé pendant le combat
//    cone   : [lacet, tangage] demi-angles (degrés) du cône de visée
//    par    : temps de référence (s) pour le bonus de vitesse
//    floor  : hauteur du sol de la zone (pour les débris)
//    open   : portes ouvertes au début du déplacement / du combat
//    waves  : vagues successives (la suivante démarre quand la précédente
//             est éliminée). Chaque apparition :
//       { t, type: grunt|heavy|sniper|drone|hostage, pos, entry, from, door,
//         delay (délai avant tir), strafe, path (otages), speed }
//       entry : popup (surgit derrière un abri), step (pas de côté),
//               walk (marche, ouvre `door`), drop (saute d'en haut),
//               fly (drones), appear (téléportation)
//    items  : bonus / barils { type: barrel|life|grenade|bonus, pos }
//    boss   : définition du boss (zone finale)
// =====================================================================

const W = [];
// fenêtres de la ruelle (façades)
W.push({ k: 'windows', facing: '+x', plane: -4, from: -72, to: -136, step: 6, ys: [4.1, 7.5, 10.9, 14.3, 17.0], seed: 4, lit: 0.35, w: 1.3, h: 1.5 });
W.push({ k: 'windows', facing: '-x', plane: 4, from: -70, to: -136, step: 6, ys: [4.1, 7.5, 10.9], seed: 8, lit: 0.3, w: 1.3, h: 1.5 });

export default {
  id: 'level1',
  name: 'OPÉRATION FERRAILLE',
  subtitle: 'MISSION 1',
  color: '#29f0ff', stars: 1,
  description: 'Entrepôt, ruelle et toit : nettoie le quartier des robots rebelles.',
  difficulty: 1.0,
  fog: { color: 0x120a24, near: 30, far: 190 },
  light: { sky: 0x8a96ff, ground: 0x402830, hemi: 2.4, sun: 0xffd6a8, sunI: 1.6, sunDir: [0.4, 1, 0.6] },
  start: { pos: [0, 1.6, 16], look: [0, 2.2, 0] },
  titleCam: { center: [0, 6, -40], radius: 46, height: 18 },

  scenery: [
    { k: 'sky', cz: -100 },
    { k: 'ground', size: 800, cz: -100 },
    { k: 'skyline', seed: 3, count: 80, center: [0, -100], rMin: 75, rMax: 240, avoid: [-48, 48, -235, 50] },

    // ------------------------------------------------ ENTREPÔT (x -14..14, z 0..-64)
    { k: 'block', mat: 'concrete', x: [-14, 14], y: [-0.2, 0.01], z: [-64, 0], tile: 4 },
    { k: 'block', mat: 'dark', x: [-14.4, 14.4], y: [9, 9.4], z: [-64.4, 0.2], tile: 0 },
    // façade avant (ouverture 6 m)
    { k: 'block', mat: 'metalWall', x: [-14.4, -3], y: [0, 9], z: [-0.2, 0.2] },
    { k: 'block', mat: 'metalWall', x: [3, 14.4], y: [0, 9], z: [-0.2, 0.2] },
    { k: 'block', mat: 'metalWall', x: [-3, 3], y: [5, 9], z: [-0.2, 0.2] },
    { k: 'block', mat: 'hazard', x: [-3.3, -3], y: [0, 5], z: [-0.25, 0.25], tile: 0.6 },
    { k: 'block', mat: 'hazard', x: [3, 3.3], y: [0, 5], z: [-0.25, 0.25], tile: 0.6 },
    { k: 'sign', text: 'ENTREPÔT 7', pos: [0, 6.6, 0.32], size: [6, 1.4], color: '#29f0ff', flicker: true },
    { k: 'sign', text: 'ROBOCORP', pos: [-8.5, 6.5, 0.32], size: [5, 1.1], color: '#ff2bd6' },
    { k: 'lamp', pos: [-6, 4.6, 2.2], floor: 0, r: 4, cable: 0.4 },
    { k: 'lamp', pos: [6, 4.6, 2.2], floor: 0, r: 4, cable: 0.4 },
    { k: 'crate', pos: [-6, 0, 6], s: 1.3, stack: true }, { k: 'crate', pos: [7, 0, 5], s: 1.2, metal: true },
    { k: 'barrel', pos: [5.5, 0, 7] }, { k: 'barrel', pos: [6.3, 0, 7.6], mat: 'green' },
    // mur gauche avec porte (z = -20)
    { k: 'block', mat: 'metalWall', x: [-14.4, -14], y: [0, 9], z: [-19.1, 0] },
    { k: 'block', mat: 'metalWall', x: [-14.4, -14], y: [0, 9], z: [-64, -20.9] },
    { k: 'block', mat: 'metalWall', x: [-14.4, -14], y: [2.6, 9], z: [-20.9, -19.1] },
    { k: 'door', id: 'dW', pos: [-14.2, 0, -20], along: 'z', w: 1.8, h: 2.6, back: -0.9, lightOff: 0.3 },
    // mur droit, mur du fond avec rideau métallique
    { k: 'block', mat: 'metalWall', x: [14, 14.4], y: [0, 9], z: [-64, 0] },
    { k: 'block', mat: 'metalWall', x: [-14.4, -4], y: [0, 9], z: [-64.4, -64] },
    { k: 'block', mat: 'metalWall', x: [4, 14.4], y: [0, 9], z: [-64.4, -64] },
    { k: 'block', mat: 'metalWall', x: [-4, 4], y: [6, 9], z: [-64.4, -64] },
    { k: 'rollerDoor', id: 'roll', pos: [0, 0, -64.2], w: 8, h: 6 },
    { k: 'block', mat: 'hazard', x: [-4, 4], y: [0, 0.03], z: [-63.8, -62.9], tile: 0.8 },
    // poutres, néons, lampes
    ...[-4, -12, -20, -28, -36, -44, -52, -60].map((z) => ({ k: 'block', mat: 'dark', x: [-14, 14], y: [8.3, 9], z: [z - 0.25, z + 0.25], tile: 0 })),
    ...[-8, -24, -40, -56].flatMap((z) => [{ k: 'lamp', pos: [-5.5, 7.2, z], r: 3.8 }, { k: 'lamp', pos: [5.5, 7.2, z], r: 3.8 }]),
    { k: 'neon', color: 'pink', x: [-13.95, -13.9], y: [6, 6.15], z: [-60, -24] },
    { k: 'neon', color: 'cyan', x: [13.9, 13.95], y: [7.2, 7.32], z: [-60, -4] },
    { k: 'sign', text: 'DANGER — ZONE 7', pos: [-13.8, 4.5, -40], size: [5, 1], color: '#ffe23a', rotY: 90 },
    { k: 'pillar', pos: [-9, 0, -12] }, { k: 'pillar', pos: [-9, 0, -32] }, { k: 'pillar', pos: [-9, 0, -52] },
    { k: 'catwalk', x: [10, 14], z: [-6, -63], y: 4.5, edgeX: 10, span: 10 },
    { k: 'pipe', from: [13.5, 8, 0], to: [13.5, 8, -64], r: 0.25, mat: 'red' },
    { k: 'pipe', from: [-13.6, 7.6, 0], to: [-13.6, 7.6, -64], r: 0.18, mat: 'steel' },
    // zone 1 : caisses
    { k: 'crate', pos: [-6, 0, -15], s: 1.45, h: 1.0 },
    { k: 'crate', pos: [-1.5, 0, -17], s: 1.3, h: 0.95 },
    { k: 'crate', pos: [4.5, 0, -15], s: 1.45, h: 1.0 }, { k: 'crate', pos: [5.9, 0, -15.6], s: 1.0, metal: true },
    { k: 'crate', pos: [-10.5, 0, -24], s: 1.3, metal: true, stack: true },
    { k: 'barrel', pos: [12.5, 0, -10] }, { k: 'barrel', pos: [12.6, 0, -11], mat: 'green' }, { k: 'barrel', pos: [11.8, 0, -10.6] },
    // zone 2 : rayonnages + chariot élévateur
    { k: 'shelf', pos: [-7.5, 0, -37], len: 9, seed: 2 },
    { k: 'shelf', pos: [7.5, 0, -37], len: 9, seed: 5 },
    { k: 'forklift', pos: [2.2, 0, -46], rotY: 160 },
    { k: 'crate', pos: [-6, 0, -47], s: 1.3, stack: true }, { k: 'crate', pos: [-7.4, 0, -48.2], s: 1.1, metal: true },
    { k: 'crate', pos: [8, 0, -48], s: 1.4 },
    // zone 3 : abords du rideau
    { k: 'crate', pos: [-6, 0, -58], s: 1.4, h: 1.0 }, { k: 'crate', pos: [-7.4, 0, -58.4], s: 1.2, stack: true },
    { k: 'crate', pos: [6, 0, -60], s: 1.4 }, { k: 'crate', pos: [3, 0, -56.5], s: 1.1, metal: true },

    // ------------------------------------------------ RUELLE (x -4..4, z -64..-140)
    // immeuble gauche (B1, h 18) avec porte z=-126
    { k: 'block', mat: 'brick', x: [-30, -4], y: [0, 18], z: [-140, -127] },
    { k: 'block', mat: 'brick', x: [-30, -4], y: [0, 18], z: [-125, -64.4] },
    { k: 'block', mat: 'brick', x: [-30, -4], y: [2.6, 18], z: [-127, -125] },
    { k: 'door', id: 'dL', pos: [-4.2, 0, -126], along: 'z', w: 1.8, h: 2.6, back: -0.8, lightOff: 0.3, light: 'cyan' },
    // immeuble droit (B2, h 12) avec porte z=-94
    { k: 'block', mat: 'brick', x: [4, 30], y: [0, 12], z: [-140, -95] },
    { k: 'block', mat: 'brick', x: [4, 30], y: [0, 12], z: [-93, -64.4] },
    { k: 'block', mat: 'brick', x: [4, 30], y: [2.6, 12], z: [-95, -93] },
    { k: 'door', id: 'dR', pos: [4.2, 0, -94], along: 'z', w: 1.8, h: 2.6, back: 0.8, lightOff: -0.3 },
    { k: 'block', mat: 'dark', x: [-30, -3.8], y: [18, 18.4], z: [-140, -64.4], tile: 0 },
    { k: 'block', mat: 'dark', x: [3.8, 30], y: [12, 12.4], z: [-140, -64.4], tile: 0 },
    ...W,
    { k: 'balcony', pos: [-4, 3.0, -84], facing: '+x' }, { k: 'balcony', pos: [-4, 6.4, -96], facing: '+x' },
    { k: 'balcony', pos: [-4, 6.4, -120], facing: '+x' },
    { k: 'balcony', pos: [4, 6.4, -90], facing: '-x' }, { k: 'balcony', pos: [4, 3.0, -114], facing: '-x' },
    { k: 'balcony', pos: [4, 6.4, -126], facing: '-x' },
    { k: 'dumpster', pos: [2.4, 0, -87] },
    { k: 'trash', pos: [-3, 0, -89], n: 4, seed: 2 }, { k: 'trash', pos: [3, 0, -131], n: 3, seed: 9 },
    { k: 'crate', pos: [2.6, 0, -122], s: 1.3, h: 1.0 }, { k: 'crate', pos: [3.3, 0, -120.6], s: 1.1, stack: true },
    { k: 'barrel', pos: [-3.2, 0, -110] }, { k: 'barrel', pos: [-3.3, 0, -111], mat: 'green' },
    { k: 'sign', text: 'BAR 88', pos: [-3.85, 6.0, -104], size: [3, 1], color: '#ff2bd6', rotY: 90, flicker: true },
    { k: 'sign', text: 'PIZZA', pos: [3.85, 5.0, -116], size: [2.6, 0.9], color: '#29f0ff', rotY: -90 },
    { k: 'sign', text: 'HÔTEL', pos: [-3.85, 11, -78], size: [3, 0.9], color: '#ffe23a', rotY: 90 },
    { k: 'pool', pos: [-2.5, 0, -104], r: 3.5, color: 'pink' }, { k: 'pool', pos: [2.5, 0, -116], r: 3, color: 'cyan' },
    { k: 'lamp', pos: [0, 7, -80], floor: 0, r: 3.5, cable: 3 }, { k: 'lamp', pos: [0, 7, -100], floor: 0, r: 3.5, cable: 3 },
    { k: 'lamp', pos: [0, 7, -130], floor: 0, r: 3.5, cable: 3 },
    { k: 'pipe', from: [3.85, 0, -105], to: [3.85, 12, -105], r: 0.15, mat: 'steel' },
    { k: 'pipe', from: [-3.85, 0, -72], to: [-3.85, 18, -72], r: 0.15, mat: 'steel' },

    // ------------------------------------------------ IMMEUBLE DU FOND + TOIT (y = 12)
    { k: 'block', mat: 'brick', x: [-22, 22], y: [0, 12], z: [-205, -140] },
    { k: 'block', mat: 'roof', x: [-22, 22], y: [12, 12.05], z: [-205, -140], tile: 6 },
    { k: 'block', mat: 'concrete', x: [-22, 22], y: [12, 13], z: [-140.6, -140], tile: 2 },
    { k: 'block', mat: 'concrete', x: [-22, 22], y: [12, 13], z: [-205, -204.4], tile: 2 },
    { k: 'block', mat: 'concrete', x: [-22, -21.4], y: [12, 13], z: [-205, -140], tile: 2 },
    { k: 'block', mat: 'concrete', x: [21.4, 22], y: [12, 13], z: [-205, -140], tile: 2 },
    { k: 'lift', id: 'lift', pos: [0, 0, -138.6], w: 3, d: 2.4, h: 12 },
    { k: 'windows', facing: '+z', plane: -140, from: -3, to: 3, step: 6, ys: [4.1, 7.5, 10.9], seed: 12, lit: 0.4, w: 1.3, h: 1.5 },
    // toit : climatiseurs, cabanon, réservoir, antennes
    { k: 'ac', pos: [-5, 12, -158] }, { k: 'ac', pos: [4.5, 12, -160] },
    { k: 'block', mat: 'brick', x: [-15, -13], y: [12, 14.5], z: [-161, -159], tile: 2 },
    { k: 'block', mat: 'brick', x: [6, 7.1], y: [12, 15.2], z: [-172, -168] },
    { k: 'block', mat: 'brick', x: [8.9, 10], y: [12, 15.2], z: [-172, -168] },
    { k: 'block', mat: 'brick', x: [7.1, 8.9], y: [14.6, 15.2], z: [-172, -168] },
    { k: 'block', mat: 'brick', x: [7.1, 8.9], y: [12, 14.6], z: [-172, -170.5] },
    { k: 'block', mat: 'dark', x: [5.8, 10.2], y: [15.2, 15.45], z: [-172.2, -167.8], tile: 0 },
    { k: 'door', id: 'dHut', pos: [8, 12, -168.2], along: 'x', w: 1.8, h: 2.6, back: -0.6, lightOff: 0.3 },
    { k: 'tank', pos: [-10, 12, -172], h: 4 },
    { k: 'antenna', pos: [15, 12, -150], h: 10 }, { k: 'antenna', pos: [-17, 12, -192], h: 8 },
    { k: 'helipad', pos: [0, 12, -190], r: 6 },
    { k: 'pipe', from: [-20, 12.4, -145], to: [-20, 12.4, -200], r: 0.2, mat: 'steel' },
    { k: 'lamp', pos: [-12, 15, -150], floor: 12, r: 4, cable: 0.2 }, { k: 'lamp', pos: [12, 15, -184], floor: 12, r: 4, cable: 0.2 },
    // panneau publicitaire géant derrière le boss
    { k: 'box', mat: 'dark', pos: [-10, 12, -208], size: [0.4, 9, 0.4] }, { k: 'box', mat: 'dark', pos: [10, 12, -208], size: [0.4, 9, 0.4] },
    { k: 'sign', text: 'ROBOCORP ★ 1995', pos: [0, 24, -208], size: [26, 6], color: '#ff2bd6', tw: 1024, th: 256 },
    { k: 'neon', color: 'cyan', x: [-13, 13], y: [20.7, 20.9], z: [-207.9, -207.7] },
  ],

  zones: [
    // ------------------------------------------------ 1. Entrepôt — quai
    {
      name: 'ENTREPÔT — QUAI', via: [[0, 1.6, 8], [0, 1.6, 1]], pos: [0, 1.6, -5], look: [0, 1.3, -19],
      moveTime: 5, cone: [42, 24], par: 14, floor: 0,
      items: [{ type: 'barrel', pos: [-8.1, 0, -16.8] }],
      waves: [
        { spawns: [
          { t: 0.3, type: 'grunt', entry: 'popup', pos: [-1.5, 0, -18.1], delay: 3.4 },
          { t: 1.0, type: 'grunt', entry: 'popup', pos: [-6, 0, -16.4] },
          { t: 1.8, type: 'grunt', entry: 'popup', pos: [4.5, 0, -16.4] },
        ] },
        { spawns: [
          { t: 0.2, type: 'grunt', entry: 'walk', door: 'dW', from: [-14.8, 0, -20], pos: [-9.8, 0, -19.2] },
          { t: 0.9, type: 'grunt', entry: 'step', from: [12.8, 4.5, -27], pos: [11, 4.5, -25] },
          { t: 1.6, type: 'grunt', entry: 'step', from: [-9, 0, -33.5], pos: [-6.5, 0, -31], strafe: 1.2 },
        ] },
      ],
    },
    // ------------------------------------------------ 2. Entrepôt — rayonnages
    {
      name: 'ENTREPÔT — STOCKAGE', via: [[1.5, 1.6, -12], [1.6, 1.6, -19], [0.4, 1.6, -23]], pos: [-0.5, 1.6, -26], look: [0, 1.6, -40],
      moveTime: 4.5, cone: [42, 26], par: 18, floor: 0,
      items: [{ type: 'life', pos: [7, 4.2, -37] }],
      waves: [
        { spawns: [
          { t: 0.4, type: 'grunt', entry: 'step', from: [-3.9, 0, -38.8], pos: [-1.7, 0, -38.8] },
          { t: 0.9, type: 'grunt', entry: 'popup', pos: [-8, 3.45, -37.2] },
          { t: 1.2, type: 'hostage', path: [[-11, 0, -31.5], [11, 0, -31.5]], speed: 2.8 },
          { t: 2.0, type: 'grunt', entry: 'step', from: [3.9, 0, -39.2], pos: [1.6, 0, -39.2] },
        ] },
        { spawns: [
          { t: 0.2, type: 'heavy', entry: 'walk', from: [-0.5, 0, -56], pos: [-0.8, 0, -44.8] },
          { t: 0.8, type: 'drone', entry: 'fly', from: [0, 7, -62], pos: [-4, 4.6, -42] },
          { t: 1.4, type: 'drone', entry: 'fly', from: [0, 7, -62], pos: [4.2, 5, -43] },
        ] },
      ],
    },
    // ------------------------------------------------ 3. Entrepôt — rideau métallique
    {
      name: 'ENTREPÔT — SORTIE', via: [[0, 1.6, -34], [0, 1.6, -43]], pos: [-0.4, 1.6, -50], look: [0, 2.2, -64],
      moveTime: 4.5, cone: [45, 26], par: 16, floor: 0, openOnArrive: ['roll'],
      items: [{ type: 'barrel', pos: [-1.9, 0, -62.2] }],
      waves: [
        { spawns: [
          { t: 0.6, type: 'grunt', entry: 'popup', pos: [-6, 0, -59.4] },
          { t: 1.6, type: 'grunt', entry: 'walk', from: [-2, 0, -70], pos: [-2.6, 0, -60.6] },
          { t: 2.1, type: 'grunt', entry: 'walk', from: [2.5, 0, -71], pos: [3.4, 0, -61.6] },
          { t: 2.8, type: 'grunt', entry: 'drop', from: [11.2, 4.5, -61], pos: [7, 0, -59.5] },
        ] },
        { spawns: [
          { t: 0.2, type: 'heavy', entry: 'walk', from: [0, 0, -76], pos: [0.2, 0, -62] },
          { t: 0.6, type: 'drone', entry: 'fly', from: [0, 4, -84], pos: [-3.2, 3.6, -58] },
          { t: 1.2, type: 'drone', entry: 'fly', from: [0, 4, -84], pos: [3.4, 4.4, -59] },
        ] },
      ],
    },
    // ------------------------------------------------ 4. Ruelle — poubelles et balcons
    {
      name: 'RUELLE', via: [[0, 1.6, -58], [0, 1.6, -66]], pos: [0, 1.6, -74], look: [0, 2.8, -92],
      moveTime: 4.5, cone: [40, 30], par: 18, floor: 0,
      items: [{ type: 'barrel', pos: [-1.6, 0, -103.4] }, { type: 'bonus', pos: [-3.3, 5.3, -84] }],
      waves: [
        { spawns: [
          { t: 0.4, type: 'grunt', entry: 'popup', pos: [2.4, 0, -88.5] },
          { t: 1.1, type: 'grunt', entry: 'step', from: [-4.8, 3.0, -84], pos: [-3.2, 3.0, -84] },
          { t: 1.8, type: 'grunt', entry: 'step', from: [4.8, 6.4, -90], pos: [3.2, 6.4, -90] },
          { t: 2.6, type: 'hostage', door: 'dR', path: [[4.7, 0, -94], [2, 0, -93], [-1.5, 0, -88], [-2.4, 0, -80]], speed: 2.4, wait: 0.5 },
          { t: 3.2, type: 'grunt', entry: 'drop', from: [3.6, 12.2, -100], pos: [1.2, 0, -99] },
        ] },
        { spawns: [
          { t: 0.2, type: 'grunt', entry: 'walk', door: 'dR', from: [4.8, 0, -94], pos: [2.2, 0, -95.6] },
          { t: 0.8, type: 'grunt', entry: 'step', from: [-4.8, 6.4, -96], pos: [-3.2, 6.4, -96] },
          { t: 1.3, type: 'heavy', entry: 'walk', from: [0, 0, -122], pos: [0, 0, -104.5], strafe: 1.0 },
        ] },
      ],
    },
    // ------------------------------------------------ 5. Ruelle — impasse
    {
      name: 'IMPASSE', via: [[-0.6, 1.6, -86], [-0.6, 1.6, -98]], pos: [-0.5, 1.6, -108], look: [0, 4, -127],
      moveTime: 5, cone: [40, 32], par: 20, floor: 0,
      items: [{ type: 'barrel', pos: [-2.8, 0, -123] }, { type: 'grenade', pos: [-3.1, 2.4, -113] }],
      waves: [
        { spawns: [
          { t: 0.3, type: 'drone', entry: 'fly', from: [0, 22, -150], pos: [-2, 6.2, -124] },
          { t: 0.7, type: 'drone', entry: 'fly', from: [6, 20, -142], pos: [2.4, 5.2, -121] },
          { t: 1.4, type: 'grunt', entry: 'popup', pos: [2.6, 0, -123.4] },
          { t: 2.0, type: 'grunt', entry: 'step', from: [4.8, 3.0, -114], pos: [3.2, 3.0, -114] },
        ] },
        { spawns: [
          { t: 0.2, type: 'heavy', entry: 'walk', door: 'dL', from: [-4.8, 0, -126], pos: [-1.6, 0, -125] },
          { t: 0.9, type: 'grunt', entry: 'drop', from: [3.7, 12.2, -130], pos: [1.4, 0, -129] },
        ] },
        { spawns: [
          { t: 0.2, type: 'grunt', entry: 'step', from: [-4.8, 6.4, -120], pos: [-3.2, 6.4, -120] },
          { t: 0.7, type: 'grunt', entry: 'step', from: [4.8, 6.4, -126], pos: [3.2, 6.4, -126] },
          { t: 1.3, type: 'drone', entry: 'fly', from: [0, 22, -150], pos: [0, 7, -128] },
        ] },
      ],
    },
    // ------------------------------------------------ 6. Toit (monte-charge)
    {
      name: 'TOIT', via: [[0, 1.6, -122], [0, 1.6, -131], [0, 1.6, -137], [0, 7.6, -137.4], [0, 13.6, -137.8], [0, 13.6, -142]],
      pos: [0, 13.6, -148], look: [0, 13.2, -166], moveTime: 9, cone: [44, 28], par: 22, floor: 12, lookAhead: 'level',
      items: [{ type: 'bonus', pos: [-11, 15.4, -162] }],
      waves: [
        { spawns: [
          { t: 0.4, type: 'grunt', entry: 'popup', pos: [-5, 12, -159.5] },
          { t: 1.0, type: 'grunt', entry: 'popup', pos: [4.5, 12, -161.5] },
          { t: 1.6, type: 'hostage', path: [[-9, 12, -165], [-6, 12, -157], [-2.5, 12, -151.5]], speed: 2.3 },
        ] },
        { spawns: [
          { t: 0.2, type: 'grunt', entry: 'walk', door: 'dHut', from: [8, 12, -169.5], pos: [6.2, 12, -165.4] },
          { t: 0.8, type: 'grunt', entry: 'step', from: [-10, 16, -173], pos: [-9.3, 16, -170.5] },
          { t: 1.4, type: 'drone', entry: 'fly', from: [0, 26, -210], pos: [-4, 17, -176] },
        ] },
        { spawns: [
          { t: 0.2, type: 'grunt', entry: 'drop', from: [-3, 28, -180], pos: [-3, 12, -171] },
          { t: 0.5, type: 'grunt', entry: 'drop', from: [4, 28, -182], pos: [2.5, 12, -173] },
          { t: 1.1, type: 'heavy', entry: 'walk', from: [8, 12, -169.5], pos: [5, 12, -166.5] },
        ] },
      ],
    },
    // ------------------------------------------------ 7. BOSS
    {
      name: 'HÉLIPORT', via: [[0, 13.6, -156], [0, 13.6, -166]], pos: [0, 13.6, -176], look: [0, 18, -198],
      moveTime: 5, cone: [46, 30], par: 60, floor: 12,
      boss: { type: 'titan', name: 'TITAN-90', scale: 1.65, pos: [0, 19, -198], range: 7, cannonHp: 12, podHp: 10, coreHp: 24, cannonDelay: 2.4, laserDelay: 3.4, missileEvery: 7.5, droneEvery: 9 },
    },
  ],
};
