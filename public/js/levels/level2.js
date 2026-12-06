// =====================================================================
//  NIVEAU 2 — « CARGAISON FANTÔME » : quai → parc à conteneurs → grue
//  → cargo → terminal → ponton (boss qui surgit de l'eau)
//  Format identique à level1.js (voir l'en-tête de ce fichier).
// =====================================================================

// ---- petites fonctions d'aide pour générer le décor
const post = (x, z) => [
  { k: 'box', mat: 'dark', pos: [x, 0, z], size: [0.25, 8.6, 0.25] },
  { k: 'lamp', pos: [x, 8.6, z], floor: 0, r: 6, cable: 0.1 },
];
const bollard = (x, z) => ({ k: 'cyl', pos: [x, 0, z], r: 0.25, h: 0.7, mat: 'dark', seg: 10 });
/** Grue portique enjambant le quai à la position z */
const crane = (z) => [
  ...[[-12, z + 4], [-12, z - 4], [12, z + 4], [12, z - 4]].map(([x, zz]) => ({ k: 'block', mat: 'yellow', x: [x - 0.5, x + 0.5], y: [0, 24], z: [zz - 0.5, zz + 0.5], tile: 0 })),
  { k: 'block', mat: 'yellow', x: [-12.5, 12.5], y: [14, 15], z: [z + 3.5, z + 4.5], tile: 0 },
  { k: 'block', mat: 'yellow', x: [-12.5, 12.5], y: [14, 15], z: [z - 4.5, z - 3.5], tile: 0 },
  { k: 'block', mat: 'yellow', x: [-16, 46], y: [22, 24], z: [z - 1, z + 1], tile: 0 },
  { k: 'block', mat: 'white', x: [2, 5], y: [18, 20.5], z: [z - 1.5, z + 1.5], tile: 0 },
  { k: 'block', mat: 'winLit', x: [1.95, 5.05], y: [19.2, 20.2], z: [z + 1.45, z + 1.55], tile: 0 },
  { k: 'box', mat: 'dark', pos: [28, 13, z], size: [0.08, 9, 0.08] },
  { k: 'container', pos: [28, 10.4, z], rotY: 0, color: '#1e8449' },
  { k: 'box', mat: 'redLight', pos: [-16, 24, z], size: [0.5, 0.5, 0.5] },
];

export default {
  id: 'level2',
  name: 'CARGAISON FANTÔME',
  subtitle: 'MISSION 2',
  color: '#3ad1c4', stars: 2,
  description: 'Les docks la nuit : conteneurs, grues, un cargo suspect… et quelque chose sous l’eau.',
  difficulty: 0.95,
  fog: { color: 0x06101f, near: 28, far: 175 },
  light: { sky: 0x7a9cff, ground: 0x203040, hemi: 2.3, sun: 0xb0c8ff, sunI: 1.4, sunDir: [-0.5, 1, 0.4] },
  start: { pos: [0, 1.6, 24], look: [0, 1.8, 0] },
  titleCam: { center: [6, 4, -70], radius: 52, height: 16 },

  scenery: [
    { k: 'sky', cz: -100 },
    { k: 'skyline', seed: 11, count: 70, center: [0, -100], rMin: 130, rMax: 260, avoid: [-60, 60, -260, 60] },
    // eau, quai, ponton
    { k: 'block', mat: 'water', x: [-320, 320], y: [-3, -1.4], z: [-520, 220], tile: 0 },
    { k: 'block', mat: 'concrete', x: [-40, 14], y: [-2, 0.01], z: [-160, 40], tile: 4 },
    { k: 'block', mat: 'concrete', x: [-8, 8], y: [-2, 0.01], z: [-206, -160], tile: 4 },
    { k: 'block', mat: 'hazard', x: [13.5, 14], y: [0, 0.04], z: [-160, 40], tile: 0.8 },
    { k: 'block', mat: 'hazard', x: [-8, 8], y: [0, 0.04], z: [-206, -205.5], tile: 0.8 },
    ...[30, 18, 6, -6, -18, -30, -42, -54, -78, -90, -114, -126, -150].map((z) => bollard(13.2, z)),
    ...[-166, -178, -190, -202].flatMap((z) => [bollard(-7.6, z), bollard(7.6, z)]),
    // hangar à gauche (limite du quai)
    { k: 'block', mat: 'rib#4a5a70', x: [-40, -22], y: [0, 11], z: [-160, 30], tile: 4 },
    { k: 'block', mat: 'dark', x: [-40, -21.6], y: [11, 11.5], z: [-160, 30], tile: 0 },
    { k: 'sign', text: 'DOCK 9', pos: [-21.9, 8, -10], size: [5, 1.3], color: '#3ad1c4', rotY: 90, flicker: true },
    { k: 'sign', text: 'ROBOCORP FRET', pos: [-21.9, 8, -70], size: [7, 1.3], color: '#ff2bd6', rotY: 90 },
    // entrée : portique et guérite
    { k: 'box', mat: 'hazard', pos: [-5, 0, 8], size: [0.6, 3, 0.6], tile: 0.6 }, { k: 'box', mat: 'hazard', pos: [5, 0, 8], size: [0.6, 3, 0.6], tile: 0.6 },
    { k: 'box', mat: 'red', pos: [-6, 0, 11], size: [2.4, 2.6, 2.4] }, { k: 'box', mat: 'winLit', pos: [-6, 1.3, 9.78], size: [1.6, 0.8, 0.05] },
    ...post(-9, 14), ...post(9, 0), ...post(-9, -24), ...post(9, -48), ...post(-9, -60), ...post(9, -84), ...post(-9, -110),
    ...post(-6, -170), ...post(6, -185), ...post(-6, -200),
    // ---- zone 1 : entrée du quai
    { k: 'crate', pos: [-3, 0, -14], s: 1.3, h: 1.0 }, { k: 'crate', pos: [4, 0, -15], s: 1.3, h: 1.0 },
    { k: 'container', pos: [-9, 0, -18], rotY: 90, color: '#b03a2e' },
    { k: 'container', pos: [9, 0, -20], rotY: 90, color: '#2471a3' }, { k: 'container', pos: [9, 2.6, -20], rotY: 90, color: '#d4ac0d' },
    { k: 'container', pos: [-15, 0, -6], rotY: 90, color: '#7d3c98' }, { k: 'container', pos: [-15, 2.6, -6], rotY: 90, color: '#ca6f1e' },
    // ---- zone 2 : parc à conteneurs
    { k: 'container', pos: [-7, 0, -40], rotY: 0, color: '#7d3c98' }, { k: 'container', pos: [-7, 2.6, -40], rotY: 0, color: '#1e8449' },
    { k: 'container', pos: [7, 0, -44], rotY: 0, color: '#ca6f1e' },
    { k: 'container', pos: [-16, 0, -40], rotY: 0, color: '#2471a3' }, { k: 'container', pos: [-16, 2.6, -40], rotY: 0, color: '#b03a2e' }, { k: 'container', pos: [-16, 5.2, -40], rotY: 0, color: '#d4ac0d' },
    { k: 'crate', pos: [1.5, 0, -37], s: 1.3, h: 1.0 },
    { k: 'forklift', pos: [-2.2, 0, -50], rotY: 200 },
    // ---- zone 3 : sous la grue
    ...crane(-70),
    { k: 'container', pos: [-5, 0, -66], rotY: 90, color: '#2e86c1' },
    { k: 'container', pos: [5, 0, -68], rotY: 90, color: '#b03a2e' },
    { k: 'crate', pos: [0, 0, -64], s: 1.3, h: 1.0 },
    { k: 'container', pos: [-16, 0, -80], rotY: 0, color: '#1e8449' }, { k: 'container', pos: [-16, 2.6, -80], rotY: 0, color: '#7d3c98' },
    // ---- zone 4 : le cargo
    { k: 'block', mat: '#4a1820', x: [20, 38], y: [-1.6, 4.5], z: [-135, -70], tile: 0 },
    { k: 'block', mat: '#2a2d36', x: [19.8, 38.2], y: [4.5, 4.6], z: [-135.2, -69.8], tile: 0 },
    { k: 'block', mat: 'white', x: [19.8, 38.2], y: [-1.45, -1.0], z: [-135.2, -69.8], tile: 0 },
    { k: 'block', mat: 'white', x: [27, 35], y: [4.5, 12], z: [-118, -104], tile: 0 },
    { k: 'block', mat: 'dark', x: [26.8, 35.2], y: [12, 12.3], z: [-118.2, -103.8], tile: 0 },
    { k: 'windows', facing: '-x', plane: 27, from: -105.5, to: -116.5, step: 2.75, ys: [7, 10.4], seed: 21, lit: 0.6, w: 1.6, h: 1.2 },
    { k: 'balcony', pos: [27, 9, -106], facing: '-x', w: 4, d: 2.5 },
    { k: 'cyl', pos: [31, 12, -112], r: 1.5, h: 5, mat: 'red' },
    { k: 'sign', text: 'ROBO MARU', pos: [19.75, 2.2, -88], size: [9, 1.8], color: '#ffe23a', bg: 'rgba(60,10,20,0.95)', rotY: -90 },
    { k: 'crate', pos: [22.5, 4.5, -96], s: 1.2, h: 1.0 }, { k: 'crate', pos: [22.5, 4.5, -100.5], s: 1.2, h: 1.0 },
    { k: 'container', pos: [31, 4.5, -82], rotY: 90, color: '#2471a3' }, { k: 'container', pos: [34, 4.5, -82], rotY: 90, color: '#ca6f1e' },
    { k: 'container', pos: [31, 7.1, -82], rotY: 90, color: '#b03a2e' }, { k: 'container', pos: [31, 4.5, -126], rotY: 90, color: '#1e8449' },
    { k: 'stairs', from: [20, 4.5, -104], to: [13, 0, -104], w: 2 },
    ...crane(-122),
    // ---- zone 5 : façade du terminal
    { k: 'block', mat: 'rib#5d6d7e', x: [-12.4, -4], y: [0, 9], z: [-140.4, -140] },
    { k: 'block', mat: 'rib#5d6d7e', x: [4, 12.4], y: [0, 9], z: [-140.4, -140] },
    { k: 'block', mat: 'rib#5d6d7e', x: [-4, 4], y: [6, 9], z: [-140.4, -140] },
    { k: 'rollerDoor', id: 'rollF', pos: [0, 0, -140.2], w: 8, h: 6 },
    { k: 'block', mat: 'dark', x: [-12.4, 12.4], y: [9, 9.4], z: [-160.4, -140], tile: 0 },
    { k: 'block', mat: 'concrete', x: [-12.4, 12.4], y: [9.4, 10.4], z: [-140.4, -140], tile: 2 },
    { k: 'sign', text: 'TERMINAL 3', pos: [0, 7.5, -139.75], size: [7, 1.4], color: '#3ad1c4', flicker: true },
    { k: 'container', pos: [-8.5, 0, -128], rotY: 90, color: '#2471a3' }, { k: 'container', pos: [8.5, 0, -130], rotY: 90, color: '#d4ac0d' },
    { k: 'crate', pos: [-4.5, 0, -127], s: 1.3, h: 1.0 },
    // ---- zone 6 : intérieur du terminal
    { k: 'block', mat: 'rib#5d6d7e', x: [-12.4, -12], y: [0, 9], z: [-160.4, -140] },
    { k: 'block', mat: 'rib#5d6d7e', x: [12, 12.4], y: [0, 9], z: [-160.4, -140] },
    { k: 'block', mat: 'rib#5d6d7e', x: [-12.4, -4], y: [0, 9], z: [-160.4, -160] },
    { k: 'block', mat: 'rib#5d6d7e', x: [4, 12.4], y: [0, 9], z: [-160.4, -160] },
    { k: 'block', mat: 'rib#5d6d7e', x: [-4, 4], y: [6, 9], z: [-160.4, -160] },
    { k: 'rollerDoor', id: 'rollB', pos: [0, 0, -160.2], w: 8, h: 6 },
    { k: 'block', mat: 'dark', x: [-10, -1.5], y: [0, 0.9], z: [-151, -149.8], tile: 0 },
    { k: 'block', mat: 'dark', x: [1.5, 10], y: [0, 0.9], z: [-151, -149.8], tile: 0 },
    { k: 'block', mat: 'grate', x: [-10, -1.5], y: [0.9, 0.95], z: [-151, -149.8], tile: 1 },
    { k: 'block', mat: 'grate', x: [1.5, 10], y: [0.9, 0.95], z: [-151, -149.8], tile: 1 },
    { k: 'catwalk', x: [-12, -8.5], z: [-142, -159.5], y: 4.5, edgeX: -8.5, span: 8 },
    { k: 'lamp', pos: [-4, 7.6, -146], r: 3.5 }, { k: 'lamp', pos: [4, 7.6, -154], r: 3.5 },
    { k: 'neon', color: 'cyan', x: [11.9, 11.95], y: [6.5, 6.62], z: [-159, -141] },
    { k: 'crate', pos: [8, 0, -157], s: 1.3, stack: true }, { k: 'crate', pos: [-6, 0, -158], s: 1.2, metal: true },
    // ponton du boss
    { k: 'helipad', pos: [0, 0, -192], r: 5 },
    { k: 'sign', text: 'DANGER EAUX PROFONDES', pos: [-7.9, 1.6, -175], size: [5, 0.9], color: '#ffe23a', rotY: 90 },
  ],

  zones: [
    {
      name: 'QUAI — ENTRÉE', via: [[0, 1.6, 14], [0, 1.6, 4]], pos: [0, 1.6, -2], look: [0, 1.4, -18],
      moveTime: 5, cone: [42, 26], par: 15, floor: 0,
      items: [{ type: 'barrel', pos: [-4.8, 0, -16.2] }],
      waves: [
        { spawns: [
          { t: 0.3, type: 'grunt', entry: 'popup', pos: [-3, 0, -15.1], delay: 3.4 },
          { t: 1.0, type: 'grunt', entry: 'popup', pos: [4, 0, -16.1] },
          { t: 1.7, type: 'grunt', entry: 'step', from: [-10.5, 0, -22.6], pos: [-6.4, 0, -22.6] },
        ] },
        { spawns: [
          { t: 0.2, type: 'sniper', entry: 'popup', pos: [9, 5.2, -20] },
          { t: 0.8, type: 'grunt', entry: 'walk', from: [2, 0, -36], pos: [1, 0, -21] },
          { t: 1.4, type: 'drone', entry: 'fly', from: [30, 10, -30], pos: [5, 5, -16] },
        ] },
      ],
    },
    {
      name: 'PARC À CONTENEURS', via: [[0, 1.6, -10], [0.8, 1.6, -19]], pos: [1, 1.6, -26], look: [0, 1.8, -44],
      moveTime: 4.5, cone: [44, 28], par: 18, floor: 0,
      items: [{ type: 'barrel', pos: [3.4, 0, -46.6] }, { type: 'bonus', pos: [-13, 9.2, -44] }],
      waves: [
        { spawns: [
          { t: 0.3, type: 'grunt', entry: 'step', from: [-7, 0, -42.6], pos: [-2.6, 0, -42.6] },
          { t: 0.9, type: 'grunt', entry: 'popup', pos: [1.5, 0, -38.1] },
          { t: 1.5, type: 'hostage', path: [[12, 0, -33], [-12, 0, -32.5]], speed: 2.8 },
          { t: 2.0, type: 'sniper', entry: 'popup', pos: [-7, 5.2, -40] },
        ] },
        { spawns: [
          { t: 0.2, type: 'heavy', entry: 'walk', from: [2, 0, -62], pos: [2, 0, -47.5] },
          { t: 0.8, type: 'grunt', entry: 'drop', from: [-5, 5.2, -39.5], pos: [-2.5, 0, -35.5] },
          { t: 1.4, type: 'drone', entry: 'fly', from: [20, 12, -60], pos: [-2, 5, -40] },
        ] },
      ],
    },
    {
      name: 'SOUS LA GRUE', via: [[0, 1.6, -34], [0.3, 1.6, -46]], pos: [0, 1.6, -56], look: [0, 3, -74],
      moveTime: 4.5, cone: [44, 32], par: 18, floor: 0,
      items: [{ type: 'grenade', pos: [-5, 3.4, -66] }],
      waves: [
        { spawns: [
          { t: 0.3, type: 'grunt', entry: 'popup', pos: [0, 0, -65.1] },
          { t: 0.9, type: 'grunt', entry: 'step', from: [-5, 0, -70.8], pos: [-2.2, 0, -70.8] },
          { t: 1.5, type: 'grunt', entry: 'step', from: [5, 0, -72.8], pos: [2.2, 0, -72.8] },
          { t: 2.2, type: 'grunt', entry: 'drop', from: [-1, 15, -74], pos: [-1, 0, -76] },
        ] },
        { spawns: [
          { t: 0.2, type: 'sniper', entry: 'popup', pos: [5, 2.6, -68] },
          { t: 0.7, type: 'heavy', entry: 'walk', from: [0, 0, -90], pos: [0, 0, -75] },
          { t: 1.2, type: 'drone', entry: 'fly', from: [20, 15, -90], pos: [-3, 6, -70] },
          { t: 1.8, type: 'drone', entry: 'fly', from: [20, 15, -90], pos: [4, 7, -72] },
        ] },
      ],
    },
    {
      name: 'LE CARGO', via: [[2, 1.6, -63], [2.5, 1.6, -74], [5, 1.6, -86]], pos: [6, 1.6, -96], look: [22, 5, -100],
      moveTime: 5, cone: [44, 30], par: 20, floor: 0,
      items: [{ type: 'life', pos: [21.5, 6.4, -92] }],
      waves: [
        { spawns: [
          { t: 0.3, type: 'grunt', entry: 'popup', pos: [23.7, 4.5, -96] },
          { t: 0.9, type: 'grunt', entry: 'popup', pos: [23.7, 4.5, -100.5] },
          { t: 1.4, type: 'grunt', entry: 'walk', from: [19.6, 4.5, -104], pos: [12, 0, -103.5] },
          { t: 2.0, type: 'hostage', path: [[12, 0, -110], [9, 0, -102], [7.5, 0, -92]], speed: 2.4 },
        ] },
        { spawns: [
          { t: 0.2, type: 'sniper', entry: 'step', from: [28.5, 9, -106], pos: [25.5, 9, -106] },
          { t: 0.8, type: 'heavy', entry: 'walk', from: [20, 4.5, -104], pos: [12.5, 0, -101.5] },
          { t: 1.3, type: 'drone', entry: 'fly', from: [40, 15, -80], pos: [16, 6, -94] },
          { t: 1.9, type: 'drone', entry: 'fly', from: [40, 15, -120], pos: [17, 7, -101] },
        ] },
      ],
    },
    {
      name: 'TERMINAL 3', via: [[4, 1.6, -104], [1, 1.6, -112]], pos: [0, 1.6, -118], look: [0, 3, -140],
      moveTime: 4.5, cone: [46, 32], par: 20, floor: 0,
      items: [{ type: 'barrel', pos: [1.6, 0, -134.4] }, { type: 'grenade', pos: [-8.5, 3.4, -128] }],
      waves: [
        { spawns: [
          { t: 0.3, type: 'grunt', entry: 'popup', pos: [-4.5, 0, -128.1] },
          { t: 0.8, type: 'grunt', entry: 'walk', door: 'rollF', from: [-1.5, 0, -146], pos: [-2, 0, -133] },
          { t: 1.3, type: 'grunt', entry: 'walk', door: 'rollF', from: [2, 0, -147], pos: [2.5, 0, -134.5] },
          { t: 2.0, type: 'grunt', entry: 'drop', from: [6, 9.4, -139.2], pos: [5.5, 0, -135] },
        ] },
        { spawns: [
          { t: 0.2, type: 'sniper', entry: 'popup', pos: [-6, 9.4, -141] },
          { t: 0.6, type: 'sniper', entry: 'popup', pos: [6, 9.4, -141] },
          { t: 1.0, type: 'heavy', entry: 'walk', door: 'rollF', from: [0, 0, -149], pos: [0, 0, -136] },
          { t: 1.6, type: 'drone', entry: 'fly', from: [0, 16, -160], pos: [-5, 6, -132] },
          { t: 2.1, type: 'drone', entry: 'fly', from: [0, 16, -160], pos: [5, 7, -131] },
        ] },
      ],
    },
    {
      name: 'HALL DES BAGAGES', via: [[0, 1.6, -128], [0, 1.6, -137]], pos: [0, 1.6, -143], look: [0, 2, -158],
      moveTime: 4, cone: [46, 30], par: 20, floor: 0,
      items: [{ type: 'bonus', pos: [8, 3.2, -157] }],
      waves: [
        { spawns: [
          { t: 0.3, type: 'grunt', entry: 'popup', pos: [-4, 0, -151.7] },
          { t: 0.9, type: 'grunt', entry: 'popup', pos: [3.5, 0, -151.7] },
          { t: 1.4, type: 'grunt', entry: 'step', from: [-11.5, 4.5, -159], pos: [-9.6, 4.5, -155] },
          { t: 1.8, type: 'hostage', path: [[11, 0, -148.6], [-11, 0, -148.4]], speed: 2.8 },
        ] },
        { spawns: [
          { t: 0.2, type: 'grunt', entry: 'walk', door: 'rollB', from: [0, 0, -166], pos: [0.5, 0, -155] },
          { t: 0.7, type: 'sniper', entry: 'appear', pos: [-10, 4.5, -157] },
          { t: 1.2, type: 'drone', entry: 'fly', from: [0, 7, -172], pos: [3, 5, -152] },
        ] },
        { spawns: [
          { t: 0.2, type: 'heavy', entry: 'walk', door: 'rollB', from: [0, 0, -168], pos: [0, 0, -155.5] },
          { t: 0.6, type: 'grunt', entry: 'drop', from: [-9, 4.5, -156], pos: [-5, 0, -155] },
          { t: 1.1, type: 'grunt', entry: 'walk', from: [6, 0, -170], pos: [5.5, 0, -156] },
        ] },
      ],
    },
    {
      name: 'PONTON', via: [[0, 1.6, -150], [0, 1.6, -158], [0, 1.6, -164]], pos: [0, 1.6, -176], look: [0, 9, -205],
      moveTime: 5, cone: [48, 32], par: 60, floor: 0,
      boss: {
        type: 'titan', name: 'LÉVIATHAN-7', scale: 1.7, pos: [0, 9, -206], range: 9,
        cannonHp: 13, podHp: 11, coreHp: 26, cannonDelay: 2.3, laserDelay: 3.2, missileEvery: 7, droneEvery: 8.5,
        palette: { armor: 0x2e6f6a, dark: 0x0f1d1c, accent: 0x3ad1c4, visor: 0x40ffd0, core: 0xff3cf0, flame: 0x40ffd0 },
      },
    },
  ],
};
