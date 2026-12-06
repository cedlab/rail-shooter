// =====================================================================
//  NIVEAU 3 — « CHAÎNE DE MONTAGE » : usine Robocorp, fonderie et presses
//  Le boss surgit du bassin de lave.
//  Format identique à level1.js (voir l'en-tête de ce fichier).
// =====================================================================

const WALL = 'rib#6e4a3a';
/** Cloison transversale avec rideau métallique (ouverture de 10 m) */
const partition = (z, id, h = 14) => [
  { k: 'block', mat: WALL, x: [-16.4, -5], y: [0, h], z: [z - 0.4, z] },
  { k: 'block', mat: WALL, x: [5, 16.4], y: [0, h], z: [z - 0.4, z] },
  { k: 'block', mat: WALL, x: [-5, 5], y: [8, h], z: [z - 0.4, z] },
  { k: 'rollerDoor', id, pos: [0, 0, z - 0.2], w: 10, h: 8 },
];
/** Bras robotisé industriel (décor) */
const arm = (x, z, flip = 1) => [
  { k: 'cyl', pos: [x, 0, z], r: 0.9, h: 0.8, mat: 'dark' },
  { k: 'cyl', pos: [x, 0.8, z], r: 0.5, h: 1.6, mat: 'orange' },
  { k: 'box', mat: 'orange', pos: [x - flip * 0.9, 2.2, z], size: [2.2, 0.45, 0.45] },
  { k: 'box', mat: 'dark', pos: [x - flip * 2.0, 1.4, z], size: [0.3, 1.6, 0.3] },
];
/** Cuve de métal en fusion */
const vat = (x, z) => [
  { k: 'cyl', pos: [x, 0, z], r: 2, h: 3, mat: 'dark' },
  { k: 'cyl', pos: [x, 3, z], r: 1.75, h: 0.06, mat: 'lava' },
  { k: 'pool', pos: [x, 0, z], r: 4.5, color: 'pink' },
];
const conveyor = (x, z0, z1) => [
  { k: 'block', mat: 'dark', x: [x - 0.7, x + 0.7], y: [0, 0.9], z: [z1, z0], tile: 0 },
  { k: 'block', mat: 'grate', x: [x - 0.6, x + 0.6], y: [0.9, 0.95], z: [z1, z0], tile: 1 },
  ...Array.from({ length: Math.floor((z0 - z1) / 4) }, (_, i) => ({ k: 'box', mat: '#6c7f9c', pos: [x, 0.95, z0 - 2 - i * 4], size: [0.6, 0.5, 0.4] })),
];
const bridge = (z, y = 6) => [
  { k: 'block', mat: 'grate', x: [-16, 16], y: [y - 0.12, y], z: [z - 1, z + 1], tile: 1 },
  { k: 'railing', from: [-16, y, z + 1], to: [16, y, z + 1], mat: 'yellow' },
  { k: 'railing', from: [-16, y, z - 1], to: [16, y, z - 1], mat: 'yellow' },
];

export default {
  id: 'level3',
  name: 'CHAÎNE DE MONTAGE',
  subtitle: 'MISSION 3',
  color: '#ff8a2a', stars: 3,
  description: 'L’usine où naissent les robots : tapis roulants, fonderie, presses… et lave.',
  difficulty: 0.9,
  fog: { color: 0x1a0b06, near: 22, far: 130 },
  light: { sky: 0xffc090, ground: 0x3a1408, hemi: 2.3, sun: 0xffa060, sunI: 1.3, sunDir: [0.3, 1, 0.5] },
  start: { pos: [0, 1.6, 6], look: [0, 1.8, -10] },
  titleCam: { center: [0, 4, -100], radius: 11, height: 7 },

  scenery: [
    // ---- enveloppe de l'usine
    { k: 'block', mat: 'concrete', x: [-16, 16], y: [-0.2, 0.01], z: [-96, 10], tile: 4 },
    { k: 'block', mat: 'concrete', x: [-16, 16], y: [-0.2, 0.01], z: [-175, -104], tile: 4 },
    { k: 'block', mat: WALL, x: [-16.4, -16], y: [0, 14], z: [-140, 10] },
    { k: 'block', mat: WALL, x: [16, 16.4], y: [0, 14], z: [-140, 10] },
    { k: 'block', mat: WALL, x: [-16.4, 16.4], y: [0, 14], z: [10, 10.4] },
    { k: 'block', mat: 'dark', x: [-16.4, 16.4], y: [14, 14.4], z: [-140, 10.4], tile: 0 },
    ...[0, -14, -28, -42, -56, -84, -112, -126].flatMap((z) => [
      { k: 'block', mat: 'dark', x: [-16, 16], y: [13.2, 14], z: [z - 0.3, z + 0.3], tile: 0 },
      { k: 'lamp', pos: [-7, 12, z - 7], r: 4, cable: 1.2 }, { k: 'lamp', pos: [7, 12, z - 7], r: 4, cable: 1.2 },
    ]),
    { k: 'neon', color: 'yellow', x: [-15.95, -15.9], y: [9, 9.12], z: [-138, 8] },
    { k: 'neon', color: 'pink', x: [15.9, 15.95], y: [9, 9.12], z: [-138, 8] },
    { k: 'sign', text: 'ROBOCORP — USINE 01', pos: [0, 10.5, 9.75], size: [10, 1.6], color: '#ff8a2a', rotY: 180 },
    { k: 'pipe', from: [-15.5, 11, 10], to: [-15.5, 11, -140], r: 0.35, mat: 'red' },
    { k: 'pipe', from: [15.5, 12, 10], to: [15.5, 12, -140], r: 0.3, mat: 'steel' },
    ...[-8, -22, -36, -50, -64].flatMap((z) => [{ k: 'pillar', pos: [-13.5, 0, z], h: 14 }, { k: 'pillar', pos: [13.5, 0, z], h: 14 }]),

    // ---- zone 1 : réception (tapis roulants)
    ...conveyor(-6, -6, -40), ...conveyor(6, -6, -40), ...conveyor(-6, -44, -60), ...conveyor(6, -44, -60),
    { k: 'crate', pos: [0, 0, -24], s: 1.4, h: 1.0 }, { k: 'crate', pos: [-11, 0, -14], s: 1.3, stack: true, metal: true },
    { k: 'crate', pos: [11, 0, -10], s: 1.3, stack: true },
    ...bridge(-32),
    // ---- zone 2 : assemblage
    { k: 'block', mat: 'yellow', x: [-5, -1], y: [0, 1], z: [-48.3, -47.7], tile: 0 },
    { k: 'block', mat: 'yellow', x: [1.5, 5.5], y: [0, 1], z: [-50.3, -49.7], tile: 0 },
    ...arm(10, -48), ...arm(-10, -52, -1),
    { k: 'sign', text: 'ASSEMBLAGE', pos: [-15.9, 7, -48], size: [5, 1.1], color: '#ffe23a', rotY: 90 },
    ...bridge(-62),
    // ---- zone 3 : porte de la fonderie
    ...partition(-70, 'r1'),
    { k: 'balcony', pos: [-10, 6, -70], facing: '+z', w: 4, d: 1.4 }, { k: 'balcony', pos: [10, 6, -70], facing: '+z', w: 4, d: 1.4 },
    { k: 'window', pos: [-10, 7.4, -69.95], facing: '+z', w: 3, h: 1.6, lit: true }, { k: 'window', pos: [10, 7.4, -69.95], facing: '+z', w: 3, h: 1.6, lit: true },
    { k: 'crate', pos: [-6, 0, -65], s: 1.3, h: 1.0 }, { k: 'crate', pos: [7, 0, -66], s: 1.2, metal: true, stack: true },
    { k: 'sign', text: 'FONDERIE', pos: [0, 10.5, -69.55], size: [7, 1.6], color: '#ff5a10', flicker: true },
    // ---- zone 4 : fonderie (canal de lave)
    { k: 'block', mat: 'lava', x: [-16, 16], y: [-1.2, -0.7], z: [-104, -96], tile: 0 },
    { k: 'block', mat: 'concrete', x: [-2, 2], y: [-0.3, 0.01], z: [-104, -96], tile: 2 },
    { k: 'railing', from: [-2, 0, -96], to: [-2, 0, -104], mat: 'yellow' }, { k: 'railing', from: [2, 0, -96], to: [2, 0, -104], mat: 'yellow' },
    { k: 'pool', pos: [-9, -0.6, -100], r: 6, color: 'pink' }, { k: 'pool', pos: [9, -0.6, -100], r: 6, color: 'pink' },
    ...vat(-9, -88), ...vat(9, -88), ...vat(-9, -118), ...vat(9, -118),
    { k: 'block', mat: 'dark', x: [-6, -2], y: [0, 1], z: [-107.3, -106.7], tile: 0 },
    { k: 'block', mat: 'dark', x: [2, 6], y: [0, 1], z: [-108.3, -107.7], tile: 0 },
    // ---- zone 5 : salle des presses
    { k: 'press', pos: [-6, 0, -130], h: 7, phase: 0 }, { k: 'press', pos: [6, 0, -130], h: 7, phase: 1.6 },
    ...partition(-140, 'r2', 22),
    // ---- salle du boss : fonderie centrale (plafond haut, bassin de lave)
    { k: 'block', mat: WALL, x: [-22.4, -22], y: [0, 22], z: [-205, -140] },
    { k: 'block', mat: WALL, x: [22, 22.4], y: [0, 22], z: [-205, -140] },
    { k: 'block', mat: WALL, x: [-22.4, -16.4], y: [0, 22], z: [-140.4, -140] },
    { k: 'block', mat: WALL, x: [16.4, 22.4], y: [0, 22], z: [-140.4, -140] },
    { k: 'block', mat: WALL, x: [-22.4, 22.4], y: [0, 22], z: [-205.4, -205] },
    { k: 'block', mat: 'dark', x: [-22.4, 22.4], y: [22, 22.4], z: [-205.4, -140], tile: 0 },
    { k: 'block', mat: 'concrete', x: [-22, 22], y: [-0.2, 0.01], z: [-175, -140], tile: 4 },
    { k: 'block', mat: 'lava', x: [-22, 22], y: [-1.2, -0.8], z: [-205, -175], tile: 0 },
    { k: 'block', mat: 'hazard', x: [-22, 22], y: [0, 0.05], z: [-175.6, -175], tile: 0.8 },
    { k: 'railing', from: [-22, 0, -175.3], to: [-1.5, 0, -175.3], mat: 'yellow' }, { k: 'railing', from: [1.5, 0, -175.3], to: [22, 0, -175.3], mat: 'yellow' },
    { k: 'pool', pos: [-10, -0.6, -190], r: 12, color: 'pink' }, { k: 'pool', pos: [10, -0.6, -190], r: 12, color: 'pink' },
    { k: 'cyl', pos: [-14, 13, -168], r: 2.4, h: 2.6, mat: 'dark' }, { k: 'cyl', pos: [-14, 15.6, -168], r: 2.1, h: 0.06, mat: 'lava' },
    { k: 'box', mat: 'dark', pos: [-14, 15.6, -168], size: [0.15, 6.4, 0.15] },
    { k: 'sign', text: 'DANGER — 1500 °C', pos: [0, 16, -204.7], size: [12, 2.2], color: '#ff5a10', flicker: true },
    { k: 'neon', color: 'yellow', x: [-21.95, -21.9], y: [12, 12.15], z: [-204, -141] },
    { k: 'neon', color: 'yellow', x: [21.9, 21.95], y: [12, 12.15], z: [-204, -141] },
    { k: 'lamp', pos: [-8, 19, -152], r: 5, cable: 3 }, { k: 'lamp', pos: [8, 19, -160], r: 5, cable: 3 },
  ],

  zones: [
    {
      name: 'RÉCEPTION', via: [[0, 1.6, 2]], pos: [0, 1.6, -4], look: [0, 1.5, -20],
      moveTime: 3.5, cone: [42, 26], par: 15, floor: 0,
      items: [{ type: 'barrel', pos: [-1.6, 0, -26.3] }],
      waves: [
        { spawns: [
          { t: 0.3, type: 'grunt', entry: 'popup', pos: [-7.6, 0, -16] },
          { t: 0.9, type: 'grunt', entry: 'popup', pos: [7.6, 0, -19] },
          { t: 1.5, type: 'grunt', entry: 'popup', pos: [0, 0, -25.2] },
        ] },
        { spawns: [
          { t: 0.2, type: 'drone', entry: 'fly', from: [0, 12, -40], pos: [-3, 5, -20] },
          { t: 0.7, type: 'drone', entry: 'fly', from: [0, 12, -40], pos: [3, 5.5, -22] },
          { t: 1.2, type: 'sniper', entry: 'step', from: [-15.5, 6, -32], pos: [-11, 6, -32] },
          { t: 1.8, type: 'grunt', entry: 'walk', from: [0, 0, -44], pos: [2.5, 0, -28.5] },
        ] },
      ],
    },
    {
      name: 'ASSEMBLAGE', via: [[2.6, 1.6, -16], [2.8, 1.6, -28]], pos: [0, 1.6, -36], look: [0, 2, -54],
      moveTime: 4.5, cone: [44, 28], par: 18, floor: 0,
      items: [{ type: 'barrel', pos: [-4.3, 0, -55] }, { type: 'life', pos: [10, 3.4, -48] }],
      waves: [
        { spawns: [
          { t: 0.3, type: 'grunt', entry: 'popup', pos: [-3, 0, -49.2] },
          { t: 0.9, type: 'grunt', entry: 'popup', pos: [3.5, 0, -51.2] },
          { t: 1.4, type: 'grunt', entry: 'walk', from: [0, 0, -68], pos: [0, 0, -56] },
          { t: 1.6, type: 'hostage', path: [[-14, 0, -42], [14, 0, -42]], speed: 2.8 },
        ] },
        { spawns: [
          { t: 0.2, type: 'heavy', entry: 'walk', from: [-8, 0, -68], pos: [-6, 0, -56] },
          { t: 0.7, type: 'grunt', entry: 'drop', from: [-4, 6, -62], pos: [-3, 0, -57] },
          { t: 1.1, type: 'grunt', entry: 'drop', from: [4, 6, -62], pos: [4, 0, -58.5] },
          { t: 1.6, type: 'drone', entry: 'fly', from: [0, 10, -66], pos: [2, 5, -50] },
        ] },
      ],
    },
    {
      name: 'PORTE DE LA FONDERIE', via: [[0, 1.6, -44]], pos: [0, 1.6, -58], look: [0, 3, -72],
      moveTime: 4, cone: [48, 30], par: 18, floor: 0, openOnArrive: ['r1'],
      items: [{ type: 'grenade', pos: [3, 2.2, -64] }],
      waves: [
        { spawns: [
          { t: 0.4, type: 'grunt', entry: 'popup', pos: [-6, 0, -66.1] },
          { t: 1.0, type: 'grunt', entry: 'walk', from: [-2, 0, -82], pos: [-2.5, 0, -67] },
          { t: 1.5, type: 'grunt', entry: 'walk', from: [2.5, 0, -83], pos: [3, 0, -68] },
          { t: 2.0, type: 'sniper', entry: 'appear', pos: [-10, 6, -69.4] },
        ] },
        { spawns: [
          { t: 0.2, type: 'heavy', entry: 'walk', from: [0, 0, -86], pos: [0, 0, -68.5] },
          { t: 0.7, type: 'drone', entry: 'fly', from: [0, 7, -92], pos: [-3, 4, -64] },
          { t: 1.1, type: 'drone', entry: 'fly', from: [0, 7, -92], pos: [3, 4.5, -65] },
          { t: 1.6, type: 'sniper', entry: 'appear', pos: [10, 6, -69.4] },
        ] },
      ],
    },
    {
      name: 'FONDERIE', via: [[0, 1.6, -64], [0, 1.6, -72], [0, 1.6, -78]], pos: [0, 1.6, -86], look: [0, 2, -108],
      moveTime: 4.5, cone: [44, 30], par: 20, floor: 0,
      items: [{ type: 'barrel', pos: [1.8, 0, -111.6] }, { type: 'bonus', pos: [-6, 3, -100] }],
      waves: [
        { spawns: [
          { t: 0.3, type: 'grunt', entry: 'popup', pos: [-4, 0, -108.2] },
          { t: 0.9, type: 'grunt', entry: 'popup', pos: [4, 0, -109.2] },
          { t: 1.5, type: 'grunt', entry: 'step', from: [9, 0, -121.5], pos: [5.5, 0, -121.5] },
          { t: 2.0, type: 'sniper', entry: 'appear', pos: [-9, 3, -118] },
        ] },
        { spawns: [
          { t: 0.2, type: 'heavy', entry: 'walk', from: [0, 0, -132], pos: [0, 0, -112] },
          { t: 0.7, type: 'drone', entry: 'fly', from: [0, 13, -130], pos: [-5, 6, -100] },
          { t: 1.2, type: 'drone', entry: 'fly', from: [0, 13, -130], pos: [5, 7, -102] },
        ] },
        { spawns: [
          { t: 0.2, type: 'grunt', entry: 'drop', from: [-4, 13, -112], pos: [-4.5, 0, -113] },
          { t: 0.6, type: 'grunt', entry: 'drop', from: [4, 13, -114], pos: [3.5, 0, -115] },
          { t: 1.1, type: 'sniper', entry: 'appear', pos: [9, 3, -118] },
        ] },
      ],
    },
    {
      name: 'SALLE DES PRESSES', via: [[0, 1.6, -96], [0, 1.6, -104], [0, 1.6, -112]], pos: [0, 1.6, -120], look: [0, 2.5, -138],
      moveTime: 4.5, cone: [44, 36], par: 20, floor: 0,
      items: [{ type: 'life', pos: [0, 4, -128] }],
      waves: [
        { spawns: [
          { t: 0.3, type: 'grunt', entry: 'popup', pos: [-6, 0, -131.6] },
          { t: 0.9, type: 'grunt', entry: 'popup', pos: [6, 0, -131.6] },
          { t: 1.4, type: 'grunt', entry: 'walk', door: 'r2', from: [0, 0, -150], pos: [0.5, 0, -136] },
        ] },
        { spawns: [
          { t: 0.2, type: 'heavy', entry: 'walk', door: 'r2', from: [0, 0, -152], pos: [-1, 0, -137] },
          { t: 0.7, type: 'sniper', entry: 'appear', pos: [6, 8.2, -130] },
          { t: 1.2, type: 'drone', entry: 'fly', from: [0, 10, -155], pos: [-3, 5, -128] },
        ] },
        { spawns: [
          { t: 0.2, type: 'hostage', path: [[-14, 0, -125], [14, 0, -125]], speed: 2.8 },
          { t: 0.6, type: 'grunt', entry: 'drop', from: [-3, 13, -136], pos: [-3, 0, -135] },
          { t: 1.0, type: 'grunt', entry: 'drop', from: [3, 13, -137], pos: [3, 0, -136] },
          { t: 1.5, type: 'sniper', entry: 'appear', pos: [-6, 8.2, -130] },
        ] },
      ],
    },
    {
      name: 'FONDERIE CENTRALE', via: [[0, 1.6, -130], [0, 1.6, -138], [0, 1.6, -146]], pos: [0, 1.6, -160], look: [0, 8, -190],
      moveTime: 5, cone: [48, 32], par: 60, floor: 0,
      boss: {
        type: 'titan', name: 'FORGE-01', scale: 1.6, pos: [0, 8, -191], range: 8,
        cannonHp: 14, podHp: 12, coreHp: 28, cannonDelay: 2.2, laserDelay: 3.1, missileEvery: 6.5, droneEvery: 8,
        palette: { armor: 0x7a2a18, dark: 0x1a0c08, accent: 0xffa020, visor: 0xffd040, core: 0x40e8ff, flame: 0xff7a20 },
      },
    },
  ],
};
