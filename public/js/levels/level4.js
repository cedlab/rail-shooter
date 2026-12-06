// =====================================================================
//  NIVEAU 4 — « ASSAUT FINAL » : sommet de la tour Robocorp à l'aube.
//  Toit → hall → salle des serveurs → laboratoire → terrasse, puis le boss
//  final qui vole autour de la tour, la ville 150 m plus bas.
//  Format identique à level1.js (voir l'en-tête de ce fichier).
// =====================================================================

const WALL = 'white';
/** Cloison intérieure avec porte coulissante (ouverture de 4 m) */
const partition = (z, id) => [
  { k: 'block', mat: WALL, x: [-16, -2], y: [0, 8], z: [z - 0.2, z + 0.2], tile: 4 },
  { k: 'block', mat: WALL, x: [2, 16], y: [0, 8], z: [z - 0.2, z + 0.2], tile: 4 },
  { k: 'block', mat: WALL, x: [-2, 2], y: [3, 8], z: [z - 0.2, z + 0.2], tile: 4 },
  { k: 'door', id, pos: [0, 0, z], along: 'x', w: 4, h: 3, back: false, light: 'cyan', lightOff: 0.3 },
  { k: 'neon', color: 'cyan', x: [-2.2, 2.2], y: [3.3, 3.4], z: [z + 0.21, z + 0.25] },
];
/** Façade vitrée avec porte coulissante en verre */
const glassFront = (z, id) => [
  { k: 'block', mat: 'glass', x: [-16, -3], y: [0, 8], z: [z - 0.1, z + 0.1] },
  { k: 'block', mat: 'glass', x: [3, 16], y: [0, 8], z: [z - 0.1, z + 0.1] },
  { k: 'block', mat: 'glass', x: [-3, 3], y: [3, 8], z: [z - 0.1, z + 0.1] },
  ...[-16, -11, -6, 6, 11, 16].map((x) => ({ k: 'block', mat: 'steel', x: [x - 0.12, x + 0.12], y: [0, 8], z: [z - 0.15, z + 0.15], tile: 0 })),
  { k: 'door', id, pos: [0, 0, z], along: 'x', w: 6, h: 3, back: false, mat: 'glass', light: 'cyan' },
];
/** Baie de serveurs (h 2,6) avec bandeaux lumineux */
const rack = (x0, x1, z0, z1) => [
  { k: 'block', mat: '#1a1e28', x: [x0, x1], y: [0, 2.6], z: [z1, z0], tile: 0 },
  { k: 'block', mat: 'neonCyan', x: [x0 + 0.1, x1 - 0.1], y: [2.2, 2.26], z: [z0, z0 + 0.03] },
  // rangées de voyants sur les côtés
  ...[0.7, 1.2, 1.7].flatMap((y) => [
    { k: 'block', mat: 'neonGreen', x: [x0 - 0.02, x0], y: [y, y + 0.04], z: [z1 + 0.5, z0 - 0.5] },
    { k: 'block', mat: 'neonGreen', x: [x1, x1 + 0.02], y: [y, y + 0.04], z: [z1 + 0.5, z0 - 0.5] },
  ]),
];
/** Cuve de clonage en verre */
const tube = (x, z) => [
  { k: 'cyl', pos: [x, 0, z], r: 1.4, h: 0.4, mat: 'dark' },
  { k: 'cyl', pos: [x, 0.4, z], r: 1.2, h: 3.6, mat: 'glass' },
  { k: 'cyl', pos: [x, 0.5, z], r: 0.3, h: 3.4, mat: 'screen' },
  { k: 'cyl', pos: [x, 4, z], r: 1.35, h: 0.3, mat: 'dark' },
  { k: 'pool', pos: [x, 0, z], r: 3, color: 'cyan' },
];
const planter = (x0, x1, z0, z1) => [
  { k: 'block', mat: WALL, x: [x0, x1], y: [0, 1], z: [z0, z1], tile: 0 },
  { k: 'block', mat: 'green', x: [x0 + 0.1, x1 - 0.1], y: [1, 1.25], z: [z0 + 0.1, z1 - 0.1], tile: 0 },
];

export default {
  id: 'level4',
  name: 'ASSAUT FINAL',
  subtitle: 'MISSION 4',
  color: '#ffd24a', stars: 4,
  description: 'Le sommet de la tour Robocorp à l’aube. Le PDG robot vous attend, 150 m au-dessus de la ville.',
  difficulty: 0.85,
  fog: { color: 0x6a4a72, near: 45, far: 280 },
  light: { sky: 0xffd8c8, ground: 0x404060, hemi: 2.6, sun: 0xffb080, sunI: 2.0, sunDir: [-0.5, 0.6, -1] },
  start: { pos: [0, 7, 30], look: [0, 1, 0] },
  titleCam: { center: [0, 2, -60], radius: 60, height: 22 },

  scenery: [
    { k: 'sky', cz: -100, stars: 0.35, moon: false, stops: [[0, '#1b2358'], [0.32, '#4f4a9a'], [0.46, '#d87aa0'], [0.53, '#ffc08a'], [0.58, '#ffe2b0'], [0.64, '#6a4a72'], [1, '#1a1426']] },
    { k: 'block', mat: '#15161f', x: [-700, 700], y: [-153, -150], z: [-800, 500], tile: 0 },
    { k: 'skyline', seed: 23, count: 130, center: [0, -60], rMin: 55, rMax: 300, avoid: [-32, 32, -165, 40], yBase: -150,
      billboards: [{ text: 'ROBOCORP', pos: [-120, -60, -260], size: [60, 14], color: '#ff2bd6', tw: 1024, th: 256, rotY: 25 }] },
    // ---- la tour et son toit (y = 0)
    { k: 'block', mat: 'rib#8a9ab8', x: [-20, 20], y: [-150, -6], z: [-150, 24], tile: 6 },
    { k: 'block', mat: 'roof', x: [-20, 20], y: [-6, 0.01], z: [-150, 24], tile: 6 },
    { k: 'block', mat: 'glass', x: [-20, 20], y: [0, 1.2], z: [23.9, 24] },
    { k: 'block', mat: 'glass', x: [-20.1, -20], y: [0, 1.2], z: [-150, 24] },
    { k: 'block', mat: 'glass', x: [20, 20.1], y: [0, 1.2], z: [-150, 24] },
    { k: 'block', mat: 'glass', x: [-20, 20], y: [0, 1.2], z: [-150.1, -150] },
    { k: 'block', mat: 'steel', x: [-20.1, 20.1], y: [1.2, 1.28], z: [-150.1, -149.95], tile: 0 },
    { k: 'block', mat: 'steel', x: [-20.1, -19.95], y: [1.2, 1.28], z: [-150, 24], tile: 0 },
    { k: 'block', mat: 'steel', x: [19.95, 20.1], y: [1.2, 1.28], z: [-150, 24], tile: 0 },
    // ---- zone 1 : héliport
    { k: 'helipad', pos: [0, 0, 14], r: 6 },
    ...planter(-4, -1, -14.6, -13.4), ...planter(2, 5, -12.6, -11.4),
    { k: 'ac', pos: [12, 0, -6], rotY: 90 }, { k: 'ac', pos: [-14, 0, 4], rotY: 90 },
    { k: 'antenna', pos: [15, 0, -30], h: 16 },
    { k: 'block', mat: WALL, x: [-15, -12.9], y: [0, 3.5], z: [-24, -20], tile: 2 },
    { k: 'block', mat: WALL, x: [-11.1, -9], y: [0, 3.5], z: [-24, -20], tile: 2 },
    { k: 'block', mat: WALL, x: [-12.9, -11.1], y: [2.6, 3.5], z: [-24, -20], tile: 2 },
    { k: 'block', mat: 'dark', x: [-12.9, -11.1], y: [0, 2.6], z: [-24, -21.5], tile: 0 },
    { k: 'door', id: 'dHut', pos: [-12, 0, -20.2], along: 'x', w: 1.8, h: 2.6, back: false },
    { k: 'sign', text: 'ROBOCORP', pos: [0, 10.5, -39.7], size: [14, 2.6], color: '#ffd24a', tw: 1024, th: 192 },
    // ---- penthouse : façade vitrée, murs, plafond
    ...glassFront(-40, 'dGlass'),
    { k: 'block', mat: WALL, x: [-16.4, -16], y: [0, 8], z: [-55, -40], tile: 4 },
    { k: 'block', mat: WALL, x: [-16.4, -16], y: [0, 8], z: [-120, -57], tile: 4 },
    { k: 'block', mat: WALL, x: [-16.4, -16], y: [2.6, 8], z: [-57, -55], tile: 4 },
    { k: 'block', mat: WALL, x: [16, 16.4], y: [0, 8], z: [-57, -40], tile: 4 },
    { k: 'block', mat: WALL, x: [16, 16.4], y: [0, 8], z: [-120, -59], tile: 4 },
    { k: 'block', mat: WALL, x: [16, 16.4], y: [2.6, 8], z: [-59, -57], tile: 4 },
    { k: 'door', id: 'el1', pos: [-16.2, 0, -56], along: 'z', w: 1.8, h: 2.6, back: -0.8, lightOff: 0.3, light: 'cyan', mat: 'yellow' },
    { k: 'door', id: 'el2', pos: [16.2, 0, -58], along: 'z', w: 1.8, h: 2.6, back: 0.8, lightOff: -0.3, light: 'cyan', mat: 'yellow' },
    { k: 'block', mat: '#22293a', x: [-16.4, 16.4], y: [8, 8.4], z: [-120, -40], tile: 0 },
    { k: 'block', mat: '#1c2230', x: [-16, 16], y: [0, 0.03], z: [-120, -40], tile: 0 },
    ...[-46, -58, -82, -104, -114].flatMap((z) => [{ k: 'neon', color: 'cyan', x: [-14, 14], y: [7.85, 8], z: [z - 0.1, z + 0.1] }, { k: 'pool', pos: [0, 0.03, z], r: 5, color: 'cyan' }]),
    // ---- zone 2 : hall d'entrée
    { k: 'block', mat: WALL, x: [-4, 4], y: [0, 1.1], z: [-52, -50.8], tile: 0 },
    { k: 'block', mat: 'neonCyan', x: [-4, 4], y: [1.1, 1.14], z: [-50.82, -50.78] },
    ...[[-7, -47], [7, -47], [-7, -62], [7, -62]].map(([x, z]) => ({ k: 'cyl', pos: [x, 0, z], r: 0.5, h: 8, mat: WALL })),
    { k: 'platform', x: [-12, 12], z: [-66, -64], y: 5, rails: [[[-12, 5, -64], [12, 5, -64]]] },
    { k: 'sign', text: 'BIENVENUE CHEZ ROBOCORP', pos: [0, 6.6, -69.75], size: [9, 1], color: '#29f0ff' },
    ...partition(-70, 'dLab'),
    // ---- zone 3 : salle des serveurs
    ...rack(-5, -3, -78, -84), ...rack(3, 5, -78, -84), ...rack(-10, -8, -78, -84), ...rack(8, 10, -78, -84),
    ...rack(-5, -3, -88, -94), ...rack(3, 5, -88, -94), ...rack(-10, -8, -88, -94), ...rack(8, 10, -88, -94),
    { k: 'block', mat: '#1a1e28', x: [-1.2, 1.2], y: [0, 1], z: [-90.6, -89.4], tile: 0 },
    { k: 'block', mat: 'neonGreen', x: [-1.1, 1.1], y: [0.85, 0.9], z: [-89.42, -89.38] },
    ...partition(-95, 'dCore'),
    // ---- zone 4 : laboratoire
    ...tube(-6, -102), ...tube(6, -102), ...tube(-6, -112), ...tube(6, -112),
    { k: 'block', mat: WALL, x: [-5, -1], y: [0, 1], z: [-106.3, -105.7], tile: 0 },
    { k: 'block', mat: WALL, x: [1, 5], y: [0, 1], z: [-108.3, -107.7], tile: 0 },
    { k: 'block', mat: 'screen', x: [-4.6, -1.4], y: [1, 1.5], z: [-106.05, -105.95] },
    { k: 'sign', text: 'LABO OMEGA', pos: [-15.9, 5.5, -108], size: [6, 1.2], color: '#40ff70', rotY: 90 },
    ...glassFront(-120, 'dDeck'),
    // ---- zone 5 : terrasse panoramique
    ...planter(-6, -2, -136.6, -135.4), ...planter(2, 6, -138.6, -137.4),
    { k: 'cyl', pos: [-12, 0, -146], r: 0.3, h: 1.2, mat: 'dark' }, { k: 'box', mat: 'steel', pos: [-12, 1.2, -146], size: [0.4, 0.4, 1.2] },
    { k: 'cyl', pos: [12, 0, -146], r: 0.3, h: 1.2, mat: 'dark' }, { k: 'box', mat: 'steel', pos: [12, 1.2, -146], size: [0.4, 0.4, 1.2] },
    { k: 'lamp', pos: [-8, 3.2, -128], floor: 0, r: 4, cable: 0.2 }, { k: 'lamp', pos: [8, 3.2, -128], floor: 0, r: 4, cable: 0.2 },
  ],

  zones: [
    {
      name: 'HÉLIPORT', via: [[0, 4.5, 22], [0, 2.2, 14]], pos: [0, 1.6, 6], look: [0, 1.5, -14],
      moveTime: 4.5, cone: [44, 28], par: 20, floor: 0,
      items: [{ type: 'barrel', pos: [-9.6, 0, -17.8] }],
      waves: [
        { spawns: [
          { t: 0.3, type: 'grunt', entry: 'popup', pos: [-2.5, 0, -15.2] },
          { t: 0.9, type: 'grunt', entry: 'popup', pos: [3.5, 0, -13.2] },
          { t: 1.4, type: 'grunt', entry: 'walk', door: 'dHut', from: [-12, 0, -21.2], pos: [-8.5, 0, -16] },
        ] },
        { spawns: [
          { t: 0.2, type: 'grunt', entry: 'drop', from: [3, 20, -30], pos: [3, 0, -22] },
          { t: 0.5, type: 'grunt', entry: 'drop', from: [-3, 20, -28], pos: [-1, 0, -20.5] },
          { t: 1.0, type: 'drone', entry: 'fly', from: [24, -8, -10], pos: [9, 4, -10] },
          { t: 1.5, type: 'drone', entry: 'fly', from: [-24, -8, -16], pos: [-8, 5, -14] },
        ] },
        { spawns: [
          { t: 0.2, type: 'sniper', entry: 'appear', pos: [-12, 3.5, -22] },
          { t: 0.7, type: 'heavy', entry: 'walk', from: [0, 0, -38], pos: [0, 0, -24] },
        ] },
      ],
    },
    {
      name: 'HALL ROBOCORP', via: [[0, 1.6, -10], [0, 1.6, -30], [0, 1.6, -38]], pos: [0, 1.6, -44], look: [0, 2, -58],
      moveTime: 5, cone: [46, 30], par: 22, floor: 0, open: ['dGlass'],
      items: [{ type: 'life', pos: [0, 1.9, -51.4] }],
      waves: [
        { spawns: [
          { t: 0.3, type: 'grunt', entry: 'popup', pos: [-2, 0, -52.5] },
          { t: 0.9, type: 'grunt', entry: 'popup', pos: [2, 0, -52.5] },
          { t: 1.4, type: 'grunt', entry: 'walk', door: 'el1', from: [-16.8, 0, -56], pos: [-10, 0, -57] },
          { t: 1.6, type: 'hostage', path: [[-12, 0, -48], [12, 0, -48]], speed: 2.8 },
        ] },
        { spawns: [
          { t: 0.2, type: 'grunt', entry: 'walk', door: 'el2', from: [16.8, 0, -58], pos: [10, 0, -58.5] },
          { t: 0.7, type: 'drone', entry: 'fly', from: [0, 7.5, -64], pos: [-3, 5, -52] },
          { t: 1.1, type: 'drone', entry: 'fly', from: [0, 7.5, -64], pos: [3, 5.5, -54] },
          { t: 1.6, type: 'sniper', entry: 'step', from: [-12, 5, -65], pos: [-7, 5, -65] },
        ] },
        { spawns: [
          { t: 0.2, type: 'heavy', entry: 'walk', door: 'dLab', from: [0, 0, -74], pos: [0, 0, -61] },
          { t: 0.8, type: 'sniper', entry: 'step', from: [12, 5, -65], pos: [7, 5, -65] },
        ] },
      ],
    },
    {
      name: 'SALLE DES SERVEURS', via: [[5, 1.6, -49], [4.5, 1.6, -57], [0.5, 1.6, -66]], pos: [0, 1.6, -73], look: [0, 2, -90],
      moveTime: 5, cone: [44, 28], par: 22, floor: 0, open: ['dLab'],
      items: [{ type: 'grenade', pos: [0, 2.2, -90] }],
      waves: [
        { spawns: [
          { t: 0.3, type: 'grunt', entry: 'step', from: [-6.5, 0, -86], pos: [-1.8, 0, -86] },
          { t: 0.9, type: 'grunt', entry: 'step', from: [6.5, 0, -87], pos: [2, 0, -87] },
          { t: 1.5, type: 'grunt', entry: 'popup', pos: [0, 0, -91.2] },
        ] },
        { spawns: [
          { t: 0.2, type: 'drone', entry: 'fly', from: [0, 6, -100], pos: [-3, 4.5, -82] },
          { t: 0.6, type: 'drone', entry: 'fly', from: [0, 6, -100], pos: [3, 5, -84] },
          { t: 1.0, type: 'sniper', entry: 'appear', pos: [-9, 2.6, -91] },
          { t: 1.5, type: 'sniper', entry: 'appear', pos: [4, 2.6, -81] },
        ] },
        { spawns: [
          { t: 0.2, type: 'heavy', entry: 'walk', door: 'dCore', from: [0, 0, -100], pos: [0, 0, -93.5] },
          { t: 0.6, type: 'grunt', entry: 'walk', from: [-13, 0, -86], pos: [-3.5, 0, -86] },
          { t: 1.0, type: 'grunt', entry: 'walk', from: [13, 0, -87.5], pos: [3.5, 0, -87.5] },
        ] },
      ],
    },
    {
      name: 'LABORATOIRE OMEGA', via: [[1.8, 1.6, -80], [1.6, 1.6, -88], [0, 1.6, -95]], pos: [0, 1.6, -99], look: [0, 2, -114],
      moveTime: 4.5, cone: [46, 30], par: 22, floor: 0, open: ['dCore'],
      items: [{ type: 'bonus', pos: [0, 2.2, -105] }],
      waves: [
        { spawns: [
          { t: 0.3, type: 'grunt', entry: 'popup', pos: [-3, 0, -106.9] },
          { t: 0.9, type: 'grunt', entry: 'popup', pos: [3, 0, -108.9] },
          { t: 1.2, type: 'hostage', path: [[12, 0, -103], [-12, 0, -103.5]], speed: 2.8 },
          { t: 1.8, type: 'grunt', entry: 'step', from: [7.5, 0, -116], pos: [3.5, 0, -116] },
        ] },
        { spawns: [
          { t: 0.2, type: 'heavy', entry: 'walk', door: 'dDeck', from: [0, 0, -125], pos: [0, 0, -114] },
          { t: 0.7, type: 'drone', entry: 'fly', from: [0, 7, -118], pos: [-3, 4.5, -106] },
          { t: 1.1, type: 'drone', entry: 'fly', from: [0, 7, -118], pos: [3, 5, -108] },
          { t: 1.6, type: 'sniper', entry: 'appear', pos: [-6, 4.3, -112] },
        ] },
        { spawns: [
          { t: 0.2, type: 'grunt', entry: 'appear', pos: [-4, 0, -114] },
          { t: 0.5, type: 'grunt', entry: 'appear', pos: [0, 0, -117] },
          { t: 0.8, type: 'grunt', entry: 'appear', pos: [4, 0, -114] },
          { t: 1.3, type: 'sniper', entry: 'appear', pos: [6, 4.3, -112] },
        ] },
      ],
    },
    {
      name: 'TERRASSE', via: [[0, 1.6, -106.5], [0, 1.6, -114], [0, 1.6, -120]], pos: [0, 1.6, -125], look: [0, 3, -142],
      moveTime: 4.5, cone: [46, 32], par: 22, floor: 0, open: ['dDeck'],
      items: [{ type: 'barrel', pos: [-1.8, 0, -144] }, { type: 'life', pos: [0, 2.6, -136] }],
      waves: [
        { spawns: [
          { t: 0.3, type: 'grunt', entry: 'popup', pos: [-4, 0, -137.2] },
          { t: 0.9, type: 'grunt', entry: 'popup', pos: [4, 0, -139.2] },
          { t: 1.3, type: 'drone', entry: 'fly', from: [-10, -12, -162], pos: [-5, 4, -140] },
          { t: 1.8, type: 'drone', entry: 'fly', from: [10, -12, -162], pos: [5, 5, -142] },
        ] },
        { spawns: [
          { t: 0.2, type: 'grunt', entry: 'drop', from: [-3, 24, -150], pos: [-3, 0, -143] },
          { t: 0.5, type: 'grunt', entry: 'drop', from: [3, 24, -152], pos: [2.5, 0, -145] },
          { t: 1.0, type: 'heavy', entry: 'drop', from: [0, 26, -150], pos: [0, 0, -146.5] },
        ] },
        { spawns: [
          { t: 0.2, type: 'sniper', entry: 'appear', pos: [-10, 0, -146] },
          { t: 0.6, type: 'sniper', entry: 'appear', pos: [10, 0, -147] },
          { t: 1.0, type: 'drone', entry: 'fly', from: [0, -14, -170], pos: [0, 6, -144] },
        ] },
      ],
    },
    {
      name: 'SOMMET DE LA TOUR', via: [[0, 1.6, -129]], pos: [0, 1.6, -132], look: [0, 7, -168],
      moveTime: 3, cone: [48, 32], par: 70, floor: 0,
      boss: {
        type: 'titan', name: 'OMEGA-99', scale: 1.8, pos: [0, 6, -168], range: 10,
        cannonHp: 15, podHp: 13, coreHp: 32, cannonDelay: 2.1, laserDelay: 3.0, missileEvery: 6, droneEvery: 7.5,
        palette: { armor: 0xe8e4dc, dark: 0x2a2620, accent: 0xffc030, visor: 0xff2a50, core: 0xff3cf0, flame: 0xffd080 },
      },
    },
  ],
};
