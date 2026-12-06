// Construction du décor à partir des données du niveau (kit de pièces simples)
import * as THREE from 'three';
import { textures, signTexture } from './textures.js';
import { boxGeo, mergeGeometries, mulberry32, DEG } from './util.js';

function lambert(opts) { return new THREE.MeshLambertMaterial(opts); }

export function createMaterials() {
  const t = textures;
  return {
    concrete: lambert({ map: t.concrete(), color: 0xb8bcc6 }),
    asphalt: lambert({ map: t.asphalt(), color: 0xa0a0b0 }),
    metalWall: lambert({ map: t.metalWall(), color: 0xb0bccc }),
    brick: lambert({ map: t.brick(), color: 0xc0a8a8 }),
    roof: lambert({ map: t.roof(), color: 0xb0aab8 }),
    crate: lambert({ map: t.crate() }),
    metalCrate: lambert({ map: t.metalCrate() }),
    hazard: lambert({ map: t.hazard() }),
    grate: lambert({ map: t.grate() }),
    dark: lambert({ color: 0x2a2e36 }),
    steel: lambert({ color: 0x7a8494 }),
    yellow: lambert({ color: 0xe6b21a }),
    orange: lambert({ color: 0xe0601a }),
    red: lambert({ color: 0xb8262c }),
    green: lambert({ color: 0x2f6a44 }),
    blue: lambert({ color: 0x2a4a8a }),
    white: lambert({ color: 0xd8dce4 }),
    black: lambert({ color: 0x0c0d12 }),
    winDark: new THREE.MeshBasicMaterial({ color: 0x10162a }),
    winLit: new THREE.MeshBasicMaterial({ color: 0xffd889 }),
    winCyan: new THREE.MeshBasicMaterial({ color: 0x8fe6ff }),
    lamp: new THREE.MeshBasicMaterial({ color: 0xfff1c4 }),
    neonPink: new THREE.MeshBasicMaterial({ color: 0xff2bd6 }),
    neonCyan: new THREE.MeshBasicMaterial({ color: 0x29f0ff }),
    neonYellow: new THREE.MeshBasicMaterial({ color: 0xffe23a }),
    neonGreen: new THREE.MeshBasicMaterial({ color: 0x40ff70 }),
    water: lambert({ color: 0x0b2a48 }),
    lava: new THREE.MeshBasicMaterial({ color: 0xff5a10 }),
    glass: new THREE.MeshBasicMaterial({ color: 0x6fdcff, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }),
    screen: new THREE.MeshBasicMaterial({ color: 0x29f0ff }),
    redLight: new THREE.MeshBasicMaterial({ color: 0xff2020 }),
    pool: new THREE.MeshBasicMaterial({ map: t.glow(), color: 0xffe7a0, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false }),
    poolPink: new THREE.MeshBasicMaterial({ map: t.glow(), color: 0xff3bd6, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }),
    poolCyan: new THREE.MeshBasicMaterial({ map: t.glow(), color: 0x29f0ff, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false }),
  };
}

const NO_COLLIDE = new Set(['pool', 'poolPink', 'poolCyan', 'neonPink', 'neonCyan', 'neonYellow', 'neonGreen', 'lamp', 'redLight', 'glass']);
const _ray = new THREE.Vector3(), _rc = new THREE.Raycaster();
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(1, 1, 1), _p = new THREE.Vector3();

export class World {
  constructor(scene) {
    this.scene = scene;
    this.mats = createMaterials();
    this.batches = new Map();
    this.root = new THREE.Group(); this.root.name = 'world';
    scene.add(this.root);
    this.colliders = []; // objets dynamiques (portes)
    this.boxes = [];     // boîtes de collision statiques
    this.doors = {};
    this.animated = []; // objets animés (antennes, néons clignotants)
    this.signMats = [];
  }

  /** Ajoute une géométrie (transformée) à un lot fusionné par matériau */
  add(mat, geo, x, y, z, rotY = 0, rotX = 0, rotZ = 0) {
    _e.set(rotX, rotY, rotZ); _q.setFromEuler(_e); _p.set(x, y, z);
    _m.compose(_p, _q, _s);
    geo.applyMatrix4(_m);
    if (!NO_COLLIDE.has(mat)) {
      geo.computeBoundingBox();
      const bb = geo.boundingBox; const sx = bb.max.x - bb.min.x, sy = bb.max.y - bb.min.y, sz = bb.max.z - bb.min.z;
      const dims = [sx, sy, sz].sort((a, b) => a - b);
      if (dims[1] > 0.14) this.boxes.push(bb.clone());
    }
    if (!this.batches.has(mat)) this.batches.set(mat, []);
    this.batches.get(mat).push(geo);
  }
  box(mat, w, h, d, x, y, z, rotY = 0, tile = 0) { this.add(mat, boxGeo(w, h, d, tile), x, y, z, rotY); }
  /** Boîte définie par des intervalles [x0,x1],[y0,y1],[z0,z1] */
  block(mat, xr, yr, zr, tile = 0) {
    const w = Math.abs(xr[1] - xr[0]), h = Math.abs(yr[1] - yr[0]), d = Math.abs(zr[1] - zr[0]);
    this.box(mat, w, h, d, (xr[0] + xr[1]) / 2, (yr[0] + yr[1]) / 2, (zr[0] + zr[1]) / 2, 0, tile);
  }
  cyl(mat, rTop, rBot, h, x, y, z, seg = 12, rotX = 0, rotZ = 0, rotY = 0) {
    this.add(mat, new THREE.CylinderGeometry(rTop, rBot, h, seg), x, y, z, rotY, rotX, rotZ);
  }

  build(scenery) {
    for (const item of scenery) {
      const fn = this['b_' + item.k];
      if (!fn) { console.warn('Élément de décor inconnu :', item.k); continue; }
      fn.call(this, item);
    }
    this.finalize();
  }

  finalize() {
    for (const [matKey, geos] of this.batches) {
      const geo = mergeGeometries(geos);
      geos.forEach((g) => g.dispose());
      const mesh = new THREE.Mesh(geo, this.mat(matKey));
      mesh.name = 'env:' + matKey;
      mesh.matrixAutoUpdate = false; mesh.updateMatrix();
      this.root.add(mesh);
    }
    this.batches.clear();
  }

  /** Lancer de rayon contre le décor : { distance, point, normal } ou null */
  raycast(ray, far = 200) {
    let best = far, hit = null;
    for (const b of this.boxes) {
      if (ray.intersectBox(b, _ray)) {
        const d = _ray.distanceTo(ray.origin);
        if (d < best && d > 0.05) {
          best = d;
          hit = hit || { point: new THREE.Vector3(), normal: new THREE.Vector3(), distance: 0 };
          hit.point.copy(_ray); hit.distance = d; hit.box = b;
        }
      }
    }
    if (hit) {
      const p = hit.point, b = hit.box, e = 0.002;
      hit.normal.set(0, 0, 0);
      if (Math.abs(p.x - b.min.x) < e) hit.normal.x = -1; else if (Math.abs(p.x - b.max.x) < e) hit.normal.x = 1;
      else if (Math.abs(p.y - b.min.y) < e) hit.normal.y = -1; else if (Math.abs(p.y - b.max.y) < e) hit.normal.y = 1;
      else if (Math.abs(p.z - b.min.z) < e) hit.normal.z = -1; else hit.normal.z = 1;
    }
    if (this.colliders.length) {
      _rc.ray.copy(ray); _rc.far = best;
      const r = _rc.intersectObjects(this.colliders, true)[0];
      if (r && r.distance < best) {
        hit = { point: r.point.clone(), normal: r.face ? r.face.normal.clone().transformDirection(r.object.matrixWorld) : new THREE.Vector3(0, 0, 1), distance: r.distance };
      }
    }
    return hit;
  }

  /** Matériau par clé ; « #rrggbb » = couleur unie, « rib#rrggbb » = tôle ondulée teintée */
  mat(key) {
    if (!this.mats[key]) {
      if (key.startsWith('rib#')) this.mats[key] = lambert({ map: textures.metalWall(), color: new THREE.Color(key.slice(3)) });
      else if (key.startsWith('#')) this.mats[key] = lambert({ color: new THREE.Color(key) });
      else { console.warn('Matériau inconnu', key); this.mats[key] = this.mats.steel; }
    }
    return this.mats[key];
  }

  update(dt, time) {
    // la lave « respire »
    this.mats.lava.color.setRGB(1, 0.3 + Math.sin(time * 2.1) * 0.08, 0.05);
    for (const d of Object.values(this.doors)) d.update(dt);
    for (const a of this.animated) a(dt, time);
  }

  // ---------------------------------------------------------------- pièces du kit
  b_block(o) { this.block(o.mat || 'concrete', o.x, o.y, o.z, o.tile ?? 4); }
  b_box(o) { this.box(o.mat || 'steel', o.size[0], o.size[1], o.size[2], o.pos[0], o.pos[1] + o.size[1] / 2, o.pos[2], (o.rotY || 0) * DEG, o.tile || 0); }

  b_ground(o) {
    const s = o.size || 700;
    this.block('asphalt', [-s / 2, s / 2], [-0.3, -0.02], [-s / 2 + (o.cz || 0), s / 2 + (o.cz || 0)], 6);
  }

  b_crate(o) {
    const s = o.s || 1.3, h = o.h || s;
    const mat = o.metal ? 'metalCrate' : 'crate';
    this.box(mat, s, h, s, o.pos[0], o.pos[1] + h / 2, o.pos[2], (o.rotY || 0) * DEG);
    if (o.stack) {
      const s2 = s * 0.85;
      this.box(mat, s2, s2, s2, o.pos[0] + 0.05, o.pos[1] + h + s2 / 2, o.pos[2] - 0.05, ((o.rotY || 0) + 12) * DEG);
    }
  }

  b_barrel(o) {
    const [x, y, z] = o.pos; const mat = o.mat || 'blue';
    this.cyl(mat, 0.4, 0.4, 1.1, x, y + 0.55, z, 12);
    this.cyl('dark', 0.42, 0.42, 0.06, x, y + 0.3, z, 12);
    this.cyl('dark', 0.42, 0.42, 0.06, x, y + 0.85, z, 12);
  }

  b_pillar(o) {
    const s = o.s || 0.7, h = o.h || 9;
    this.box('steel', s, h, s, o.pos[0], o.pos[1] + h / 2, o.pos[2]);
    this.box('hazard', s + 0.04, 1.2, s + 0.04, o.pos[0], o.pos[1] + 0.6, o.pos[2], 0, 0.5);
  }

  b_lamp(o) {
    const [x, y, z] = o.pos;
    this.box('dark', 1.4, 0.18, 0.5, x, y + 0.12, z);
    this.box('lamp', 1.2, 0.06, 0.36, x, y, z);
    this.box('dark', 0.04, (o.cable || 1.5), 0.04, x, y + 0.2 + (o.cable || 1.5) / 2, z);
    const r = o.r || 3.2;
    const g = new THREE.PlaneGeometry(r * 2, r * 2); g.rotateX(-Math.PI / 2);
    this.add(o.color === 'pink' ? 'poolPink' : o.color === 'cyan' ? 'poolCyan' : 'pool', g, x, (o.floor ?? 0) + 0.03, z);
  }

  b_pool(o) {
    const r = o.r || 3; const g = new THREE.PlaneGeometry(r * 2, r * 2); g.rotateX(-Math.PI / 2);
    this.add(o.color === 'pink' ? 'poolPink' : o.color === 'cyan' ? 'poolCyan' : 'pool', g, o.pos[0], o.pos[1] + 0.03, o.pos[2]);
  }

  b_railing(o) {
    const a = new THREE.Vector3(...o.from), b = new THREE.Vector3(...o.to);
    const h = o.h || 1.05, mat = o.mat || 'yellow';
    const dir = b.clone().sub(a); const len = dir.length(); const ang = Math.atan2(dir.x, dir.z);
    const mid = a.clone().add(b).multiplyScalar(0.5);
    const slope = Math.atan2(dir.y, Math.hypot(dir.x, dir.z));
    // main courante et lisse
    for (const hh of [h, h * 0.5]) {
      const g = boxGeo(0.06, 0.06, len); g.rotateX(-slope);
      this.add(mat, g, mid.x, mid.y + hh, mid.z, ang);
    }
    const n = Math.max(1, Math.round(len / 1.6));
    for (let i = 0; i <= n; i++) {
      const p = a.clone().lerp(b, i / n);
      this.box(mat, 0.07, h, 0.07, p.x, p.y + h / 2, p.z);
    }
  }

  b_catwalk(o) {
    const [x0, x1] = o.x, [z0, z1] = o.z, y = o.y;
    this.block('grate', [x0, x1], [y - 0.15, y], [z0, z1], 1);
    this.block('dark', [x0, x1], [y - 0.4, y - 0.15], [z0 - 0.0, z0 + 0.15]);
    // supports
    for (let z = Math.max(z0, z1) - 1; z > Math.min(z0, z1); z -= (o.span || 10)) {
      this.box('steel', 0.25, y - 0.15, 0.25, o.edgeX ?? x0, (y - 0.15) / 2 + (o.base || 0), z);
    }
    const ex = o.edgeX ?? x0;
    this.b_railing({ from: [ex, y, z0], to: [ex, y, z1] });
  }

  b_shelf(o) {
    const [x, y, z] = o.pos; const len = o.len || 8, h = o.h || 3.4, d = o.d || 1.2;
    const alongX = (o.along || 'x') === 'x';
    const rnd = mulberry32(o.seed || 1);
    const n = Math.round(len / 2.4);
    for (let i = 0; i <= n; i++) {
      const t = -len / 2 + (i / n) * len;
      for (const s of [-1, 1]) {
        const px = alongX ? x + t : x + s * d / 2, pz = alongX ? z + s * d / 2 : z + t;
        this.box('orange', 0.12, h, 0.12, px, y + h / 2, pz);
      }
    }
    const levels = [0.15, 1.35, 2.55];
    levels.forEach((ly, li) => {
      if (alongX) this.box('steel', len, 0.08, d, x, y + ly, z); else this.box('steel', d, 0.08, len, x, y + ly, z);
      if (li < 3) {
        for (let t = -len / 2 + 0.6; t < len / 2 - 0.5; t += 1.0 + rnd() * 0.4) {
          if (rnd() < 0.25) continue;
          const s = 0.6 + rnd() * 0.35;
          const px = alongX ? x + t : x + (rnd() - 0.5) * 0.2, pz = alongX ? z + (rnd() - 0.5) * 0.2 : z + t;
          this.box(rnd() < 0.3 ? 'metalCrate' : 'crate', s, s * 0.85, s, px, y + ly + 0.04 + s * 0.425, pz, (rnd() - 0.5) * 0.3);
        }
      }
    });
    // dessus (où peuvent se cacher des robots)
    if (alongX) this.box('steel', len, 0.08, d, x, y + h, z); else this.box('steel', d, 0.08, len, x, y + h, z);
  }

  b_door(o) {
    const [x, y, z] = o.pos; const w = o.w || 1.6, h = o.h || 2.6;
    const alongX = (o.along || 'z') === 'x';
    // cadre
    const fw = 0.15, fd = 0.5;
    if (alongX) {
      this.box('dark', fw, h, fd, x - w / 2 - fw / 2, y + h / 2, z); this.box('dark', fw, h, fd, x + w / 2 + fw / 2, y + h / 2, z);
      this.box('dark', w + fw * 2, fw, fd, x, y + h + fw / 2, z);
      if (o.back !== false) this.box('black', w, h, 0.05, x, y + h / 2, z + (o.back || -0.3));
    } else {
      this.box('dark', fd, h, fw, x, y + h / 2, z - w / 2 - fw / 2); this.box('dark', fd, h, fw, x, y + h / 2, z + w / 2 + fw / 2);
      this.box('dark', fd, fw, w + fw * 2, x, y + h + fw / 2, z);
      if (o.back !== false) this.box('black', 0.05, h, w, x + (o.back || -0.3), y + h / 2, z);
    }
    // lampe au-dessus
    this.box(o.light === 'cyan' ? 'neonCyan' : 'redLight', alongX ? 0.5 : 0.2, 0.12, alongX ? 0.2 : 0.5, x + (alongX ? 0 : (o.lightOff || 0.25)), y + h + 0.35, z + (alongX ? (o.lightOff || 0.25) : 0));
    const panel = new THREE.Mesh(alongX ? boxGeo(w, h, 0.12) : boxGeo(0.12, h, w), this.mat(o.mat || 'steel'));
    panel.position.set(x, y + h / 2, z);
    this.root.add(panel); this.colliders.push(panel);
    const door = {
      panel, open: 0, target: 0, closed: panel.position.clone(),
      slide: alongX ? new THREE.Vector3(w * 0.95, 0, 0) : new THREE.Vector3(0, 0, -w * 0.95),
      update(dt) {
        if (this.open === this.target) return;
        const sp = 3 * dt; this.open += Math.sign(this.target - this.open) * Math.min(sp, Math.abs(this.target - this.open));
        this.panel.position.copy(this.closed).addScaledVector(this.slide, this.open);
      },
      openNow() { this.target = 1; }, close() { this.target = 0; },
      reset() { this.open = this.target = 0; this.panel.position.copy(this.closed); },
    };
    if (o.slideDir === -1) door.slide.negate();
    this.doors[o.id] = door;
  }

  b_rollerDoor(o) {
    const [x, y, z] = o.pos; const w = o.w || 8, h = o.h || 6;
    this.box('hazard', 0.4, h, 0.6, x - w / 2 - 0.2, y + h / 2, z, 0, 0.6);
    this.box('hazard', 0.4, h, 0.6, x + w / 2 + 0.2, y + h / 2, z, 0, 0.6);
    this.box('dark', w + 1.2, 0.8, 0.9, x, y + h + 0.4, z);
    const g = boxGeo(w, h, 0.15, 0);
    const panel = new THREE.Mesh(g, this.mats.metalWall);
    panel.position.set(x, y + h / 2, z);
    this.root.add(panel); this.colliders.push(panel);
    const h0 = h;
    this.doors[o.id] = {
      panel, open: 0, target: 0,
      update(dt) {
        if (this.open === this.target) return;
        this.open += Math.sign(this.target - this.open) * Math.min(dt * 0.9, Math.abs(this.target - this.open));
        const vis = Math.max(0.05, 1 - this.open);
        this.panel.scale.y = vis; this.panel.position.y = y + h0 - (h0 * vis) / 2;
      },
      openNow() { this.target = 1; }, close() { this.target = 0; },
      reset() { this.open = this.target = 0; this.panel.scale.y = 1; this.panel.position.y = y + h0 / 2; },
    };
  }

  b_dumpster(o) {
    const [x, y, z] = o.pos; const r = (o.rotY || 0) * DEG;
    this.box('green', 2.2, 1.3, 1.3, x, y + 0.75, z, r);
    this.box('dark', 2.3, 0.12, 1.4, x, y + 1.45, z, r);
    this.box('dark', 2.0, 0.1, 0.1, x + Math.sin(r) * 0.7, y + 0.1, z + Math.cos(r) * 0.7, r);
  }

  b_window(o) {
    const [x, y, z] = o.pos; const w = o.w || 1.6, h = o.h || 1.4;
    const f = o.facing || '+x';
    const mat = o.lit ? (o.lit === 'cyan' ? 'winCyan' : 'winLit') : 'winDark';
    const n = f[1] === 'x' ? 'x' : 'z', s = f[0] === '+' ? 1 : -1;
    if (n === 'x') {
      this.box(mat, 0.05, h, w, x - s * 0.05, y, z);
      this.box('dark', 0.25, 0.12, w + 0.3, x + s * 0.08, y - h / 2 - 0.06, z);
      this.box('dark', 0.15, 0.1, w + 0.2, x + s * 0.02, y + h / 2 + 0.05, z);
      this.box('dark', 0.12, h, 0.06, x + s * 0.02, y, z);
    } else {
      this.box(mat, w, h, 0.05, x, y, z - s * 0.05);
      this.box('dark', w + 0.3, 0.12, 0.25, x, y - h / 2 - 0.06, z + s * 0.08);
      this.box('dark', w + 0.2, 0.1, 0.15, x, y + h / 2 + 0.05, z + s * 0.02);
      this.box('dark', 0.06, h, 0.12, x, y, z + s * 0.02);
    }
  }

  /** Rangées de fenêtres sur une façade */
  b_windows(o) {
    const rnd = mulberry32(o.seed || 5);
    for (const y of o.ys) {
      for (let t = o.from; (o.from < o.to ? t <= o.to : t >= o.to); t += o.step * Math.sign(o.to - o.from)) {
        const lit = rnd() < (o.lit ?? 0.3) ? (rnd() < 0.2 ? 'cyan' : true) : false;
        const pos = o.facing[1] === 'x' ? [o.plane, y, t] : [t, y, o.plane];
        this.b_window({ pos, facing: o.facing, lit, w: o.w, h: o.h });
      }
    }
  }

  b_stairs(o) {
    const a = new THREE.Vector3(...o.from), b = new THREE.Vector3(...o.to);
    const w = o.w || 1.2; const dy = b.y - a.y; const steps = Math.max(2, Math.round(Math.abs(dy) / 0.25));
    const horiz = new THREE.Vector3(b.x - a.x, 0, b.z - a.z); const hl = horiz.length(); const ang = Math.atan2(horiz.x, horiz.z);
    for (let i = 0; i < steps; i++) {
      const t = (i + 0.5) / steps;
      const p = a.clone().lerp(b, t);
      const g = boxGeo(w, 0.08, hl / steps + 0.05); this.add('grate', g, p.x, p.y, p.z, ang);
    }
    // limons
    const mid = a.clone().add(b).multiplyScalar(0.5); const len = a.distanceTo(b); const slope = Math.atan2(dy, hl);
    for (const s of [-1, 1]) {
      const g = boxGeo(0.08, 0.25, len); g.rotateX(-slope);
      const off = new THREE.Vector3(Math.cos(ang) * s * w / 2, 0, -Math.sin(ang) * s * w / 2);
      this.add('dark', g, mid.x + off.x, mid.y, mid.z + off.z, ang);
    }
    if (o.rail !== false) {
      const off = new THREE.Vector3(Math.cos(ang) * w / 2, 0, -Math.sin(ang) * w / 2).multiplyScalar(o.railSide || 1);
      this.b_railing({ from: [a.x + off.x, a.y, a.z + off.z], to: [b.x + off.x, b.y, b.z + off.z], mat: 'dark' });
    }
  }

  b_platform(o) {
    this.block('grate', o.x, [o.y - 0.12, o.y], o.z, 1);
    if (o.rails) for (const r of o.rails) this.b_railing({ from: r[0], to: r[1], mat: 'dark' });
  }

  /** Balcon (plateforme + garde-corps) contre une façade */
  b_balcony(o) {
    const [x, y, z] = o.pos; const w = o.w || 2.6, d = o.d || 1.3; const s = (o.facing || '+x')[0] === '+' ? 1 : -1;
    if ((o.facing || '+x')[1] === 'z') { // façade orientée vers ±Z
      const zo = z + s * d;
      this.block('grate', [x - w / 2, x + w / 2], [y - 0.12, y], [Math.min(z, zo), Math.max(z, zo)], 1);
      this.b_railing({ from: [x - w / 2, y, zo], to: [x + w / 2, y, zo], mat: 'dark' });
      this.b_railing({ from: [x - w / 2, y, z], to: [x - w / 2, y, zo], mat: 'dark' });
      this.b_railing({ from: [x + w / 2, y, z], to: [x + w / 2, y, zo], mat: 'dark' });
      return;
    }
    const xo = x + s * d;
    this.block('grate', [Math.min(x, xo), Math.max(x, xo)], [y - 0.12, y], [z - w / 2, z + w / 2], 1);
    this.b_railing({ from: [xo, y, z - w / 2], to: [xo, y, z + w / 2], mat: 'dark' });
    this.b_railing({ from: [x, y, z - w / 2], to: [xo, y, z - w / 2], mat: 'dark' });
    this.b_railing({ from: [x, y, z + w / 2], to: [xo, y, z + w / 2], mat: 'dark' });
  }

  /** Monte-charge : la plateforme suit la caméra quand elle passe dessus */
  b_lift(o) {
    const [x, y, z] = o.pos; const w = o.w || 3, d = o.d || 2.4, h = o.h || 12;
    for (const s of [-1, 1]) this.box('hazard', 0.3, h + 1.5, 0.3, x + s * (w / 2 + 0.2), y + (h + 1.5) / 2, z - d / 2 + 0.15, 0, 0.6);
    this.box('dark', w + 0.8, 0.4, 0.5, x, y + h + 1.6, z - d / 2 + 0.15);
    const grp = new THREE.Group();
    const plat = new THREE.Mesh(boxGeo(w, 0.15, d, 1), this.mats.grate); plat.position.y = -0.075; grp.add(plat);
    for (const s of [-1, 1]) { const r = new THREE.Mesh(boxGeo(0.08, 1.0, d), this.mats.yellow); r.position.set(s * w / 2, 0.5, 0); grp.add(r); }
    const r2 = new THREE.Mesh(boxGeo(w, 0.08, 0.08), this.mats.yellow); r2.position.set(0, 1.0, d / 2); grp.add(r2);
    grp.position.set(x, y, z); this.root.add(grp);
    const world = this;
    this.doors[o.id || 'lift'] = {
      grp, update() {
        const c = world.camera; if (!c) return;
        const p = c.position;
        if (Math.abs(p.x - x) < w && Math.abs(p.z - z) < d) grp.position.y = Math.min(y + h, Math.max(y, p.y - 1.6));
      },
      openNow() {}, close() {}, reset() { grp.position.y = y; },
    };
  }

  b_ac(o) {
    const [x, y, z] = o.pos; const r = (o.rotY || 0) * DEG; const s = o.s || 1;
    this.box('white', 2.2 * s, 1.5 * s, 1.6 * s, x, y + 0.75 * s, z, r);
    this.box('dark', 1.9 * s, 0.05, 1.3 * s, x, y + 1.51 * s, z, r);
    this.cyl('steel', 0.55 * s, 0.55 * s, 0.1, x, y + 1.55 * s, z, 16);
    this.box('dark', 1.6 * s, 0.9 * s, 0.05, x + Math.sin(r) * 0.81 * s, y + 0.7 * s, z + Math.cos(r) * 0.81 * s, r);
  }

  b_tank(o) {
    const [x, y, z] = o.pos; const h = o.h || 4;
    for (const [dx, dz] of [[-1.2, -1.2], [1.2, -1.2], [-1.2, 1.2], [1.2, 1.2]]) this.box('dark', 0.2, h, 0.2, x + dx, y + h / 2, z + dz);
    this.block('grate', [x - 2, x + 2], [y + h - 0.1, y + h], [z - 2, z + 2], 1);
    this.cyl('brick', 1.6, 1.6, 3, x, y + h + 1.5, z, 16);
    this.cyl('dark', 0.2, 1.75, 0.8, x, y + h + 3.4, z, 16);
    this.b_railing({ from: [x - 2, y + h, z + 2], to: [x + 2, y + h, z + 2], mat: 'dark' });
  }

  b_antenna(o) {
    const [x, y, z] = o.pos; const h = o.h || 8;
    this.cyl('steel', 0.06, 0.12, h, x, y + h / 2, z, 6);
    for (let i = 1; i < 4; i++) this.box('steel', 1.2 - i * 0.25, 0.05, 0.05, x, y + h * i / 4, z);
    const light = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff2020 }));
    light.position.set(x, y + h + 0.1, z); this.root.add(light);
    const ph = Math.random() * 3;
    this.animated.push((dt, t) => { light.visible = ((t + ph) % 1.6) < 0.8; });
  }

  b_sign(o) {
    const [x, y, z] = o.pos; const [w, h] = o.size || [4, 1];
    const tex = signTexture(o.text, o.color || '#ff2bd6', o.bg, o.tw || 512, o.th || 128);
    const mat = new THREE.MeshBasicMaterial({ map: tex });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    m.position.set(x, y, z); m.rotation.y = (o.rotY || 0) * DEG;
    this.root.add(m);
    this.box('dark', w + 0.2, h + 0.2, 0.1, x - Math.sin(m.rotation.y) * 0.06, y, z - Math.cos(m.rotation.y) * 0.06, m.rotation.y);
    if (o.flicker) {
      const base = mat.color.clone();
      this.animated.push((dt, t) => { const f = (Math.sin(t * 23) > 0.96 || (t % 5) < 0.12) ? 0.25 : 1; mat.color.copy(base).multiplyScalar(f); });
    }
  }

  b_neon(o) { // tube néon simple
    this.block(o.color === 'cyan' ? 'neonCyan' : o.color === 'yellow' ? 'neonYellow' : 'neonPink', o.x, o.y, o.z, 0);
  }

  b_helipad(o) {
    const [x, y, z] = o.pos; const r = o.r || 6;
    this.cyl('dark', r, r, 0.08, x, y + 0.04, z, 32);
    const ring = new THREE.RingGeometry(r * 0.78, r * 0.86, 32); ring.rotateX(-Math.PI / 2);
    this.add('neonYellow', ring, x, y + 0.09, z);
    // "H"
    this.box('white', 0.6, 0.02, 4, x - 1.2, y + 0.09, z); this.box('white', 0.6, 0.02, 4, x + 1.2, y + 0.09, z); this.box('white', 1.8, 0.02, 0.6, x, y + 0.09, z);
  }

  b_forklift(o) {
    const [x, y, z] = o.pos; const r = (o.rotY || 0) * DEG;
    const cx = Math.cos(r), sx = Math.sin(r);
    const at = (dx, dz) => [x + dx * cx + dz * sx, z - dx * sx + dz * cx];
    let p = at(0, 0); this.box('yellow', 1.4, 1.1, 2.2, p[0], y + 0.85, p[1], r);
    p = at(0, 0.5); this.box('dark', 1.3, 0.1, 1.2, p[0], y + 2.3, p[1], r);
    for (const dx of [-0.6, 0.6]) { p = at(dx, 0.0); this.box('dark', 0.08, 1.2, 0.08, p[0], y + 1.85, p[1], r); }
    p = at(0, -1.3); this.box('dark', 1.2, 2.6, 0.15, p[0], y + 1.3, p[1], r);
    for (const dx of [-0.35, 0.35]) { p = at(dx, -1.9); this.box('steel', 0.15, 0.08, 1.1, p[0], y + 0.15, p[1], r); }
    for (const [dx, dz] of [[-0.75, 0.7], [0.75, 0.7], [-0.75, -0.6], [0.75, -0.6]]) { p = at(dx, dz); this.cyl('black', 0.32, 0.32, 0.25, p[0], y + 0.32, p[1], 10, 0, Math.PI / 2, r); }
  }

  b_pipe(o) {
    const a = new THREE.Vector3(...o.from), b = new THREE.Vector3(...o.to);
    const len = a.distanceTo(b); const g = new THREE.CylinderGeometry(o.r || 0.15, o.r || 0.15, len, 8);
    g.rotateX(Math.PI / 2); // aligné sur Z
    const mid = a.clone().add(b).multiplyScalar(0.5);
    const dir = b.clone().sub(a).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
    _m.compose(mid, q, _s); g.applyMatrix4(_m);
    if (!this.batches.has(o.mat || 'steel')) this.batches.set(o.mat || 'steel', []);
    this.batches.get(o.mat || 'steel').push(g);
  }

  b_trash(o) {
    const [x, y, z] = o.pos; const rnd = mulberry32(o.seed || 3);
    for (let i = 0; i < (o.n || 3); i++) {
      const g = new THREE.IcosahedronGeometry(0.4 + rnd() * 0.15, 0); g.scale(1, 0.75, 1);
      this.add('black', g, x + (rnd() - 0.5) * 1.4, y + 0.3, z + (rnd() - 0.5) * 1.2, rnd() * 3);
    }
  }

  /** Ciel nocturne + étoiles + lune */
  /** Cylindre plein : { pos (base), r, h, mat, rTop, seg } */
  b_cyl(o) {
    const [x, y, z] = o.pos; const h = o.h || 1;
    this.cyl(o.mat || 'steel', o.rTop ?? o.r ?? 0.5, o.r ?? 0.5, h, x, y + h / 2, z, o.seg || 16);
  }

  /** Conteneur maritime 6 × 2,6 × 2,4 m. rotY 0 : long côté selon X, 90 : selon Z */
  b_container(o) {
    const [x, y, z] = o.pos; const r = (o.rotY || 0) * Math.PI / 180;
    const along = Math.abs(Math.sin(r)) > 0.5;
    const L = 6.1, H = 2.6, W = 2.44;
    const sx = along ? W : L, sz = along ? L : W;
    this.block('rib' + (o.color || '#b03a2e'), [x - sx / 2, x + sx / 2], [y, y + H], [z - sz / 2, z + sz / 2], 2.6);
    this.block('dark', [x - sx / 2 - 0.03, x + sx / 2 + 0.03], [y + H - 0.12, y + H + 0.02], [z - sz / 2 - 0.03, z + sz / 2 + 0.03], 0);
    this.block('dark', [x - sx / 2 - 0.03, x + sx / 2 + 0.03], [y, y + 0.12], [z - sz / 2 - 0.03, z + sz / 2 + 0.03], 0);
  }

  /** Presse hydraulique animée (décor) */
  b_press(o) {
    const [x, y, z] = o.pos; const h = o.h || 7, w = o.w || 3;
    for (const s of [-1, 1]) this.box('yellow', 0.5, h, 0.5, x + s * w / 2, y + h / 2, z);
    this.box('dark', w + 1, 1.2, 1.6, x, y + h + 0.6, z);
    this.box('hazard', w + 0.6, 0.6, 1.8, x, y + 0.3, z, 0, 0.6);
    const ram = new THREE.Mesh(boxGeo(w - 0.6, 1.6, 1.3), this.mats.steel);
    this.root.add(ram);
    const ph = o.phase || 0, top = y + h - 1, bot = y + 1.5;
    this.animated.push((dt, t) => {
      const k = Math.max(0, Math.sin(t * 1.6 + ph)); ram.position.set(x, top - (top - bot) * Math.pow(k, 4), z);
    });
  }

  b_sky(o) {
    const sky = new THREE.Mesh(new THREE.SphereGeometry(450, 24, 16), new THREE.MeshBasicMaterial({ map: textures.sky(o.stops), side: THREE.BackSide, fog: false, depthWrite: false }));
    sky.renderOrder = -10; sky.position.set(0, 0, o.cz || -100); this.root.add(sky); this.sky = sky;
    const rnd = mulberry32(42); const n = 500; const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const th = rnd() * Math.PI * 2, ph = rnd() * 1.2 + 0.25;
      pos[i * 3] = Math.cos(th) * Math.cos(ph) * 400; pos[i * 3 + 1] = Math.sin(ph) * 400; pos[i * 3 + 2] = Math.sin(th) * Math.cos(ph) * 400 + (o.cz || -100);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const stars = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, fog: false, depthWrite: false, transparent: true, opacity: o.stars ?? 1 }));
    stars.renderOrder = -9; this.root.add(stars);
    if (o.moon === false) return;
    const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: textures.glow(), color: 0xffe9d0, fog: false, depthWrite: false }));
    moon.position.set(-120, 140, -380); moon.scale.set(60, 60, 1); moon.renderOrder = -8; this.root.add(moon);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(9, 24), new THREE.MeshBasicMaterial({ color: 0xfff4e0, fog: false }));
    disc.position.copy(moon.position).add(new THREE.Vector3(0, 0, 1)); disc.lookAt(0, 0, 0); disc.renderOrder = -7; this.root.add(disc);
  }

  /** Gratte-ciels lointains (non éclairés, fusionnés) */
  b_skyline(o) {
    const rnd = mulberry32(o.seed || 7);
    const [cx, cz] = o.center || [0, -100];
    const fp = o.avoid || [-40, 40, -220, 40];
    const geosByTex = new Map();
    let placed = 0, tries = 0;
    while (placed < (o.count || 60) && tries < 2000) {
      tries++;
      const a = rnd() * Math.PI * 2, r = (o.rMin || 70) + rnd() * ((o.rMax || 200) - (o.rMin || 70));
      const x = cx + Math.cos(a) * r * 1.0, z = cz + Math.sin(a) * r;
      const w = 10 + rnd() * 18, d = 10 + rnd() * 18, h = 18 + rnd() * rnd() * 90;
      if (x + w / 2 > fp[0] && x - w / 2 < fp[1] && z + d / 2 > fp[2] && z - d / 2 < fp[3]) continue;
      const seed = 1 + Math.floor(rnd() * 4);
      const g = boxGeo(w, h, d, 0);
      // uv : 1 répétition = 8m x 16m
      const uv = g.attributes.uv; const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
      for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) {
        const k = f * 4 + i;
        if (f === 2 || f === 3) uv.setXY(k, 0.01, 0.99); // toit sombre
        else uv.setXY(k, uv.getX(k) * dims[f][0] / 8, uv.getY(k) * dims[f][1] / 16);
      }
      g.translate(x, h / 2 + (o.yBase || 0), z);
      if (!geosByTex.has(seed)) geosByTex.set(seed, []);
      geosByTex.get(seed).push(g);
      if (rnd() < 0.35) { // antenne lumineuse
        const ag = new THREE.BoxGeometry(0.6, 0.6, 0.6); ag.translate(x, h + 2 + (o.yBase || 0), z);
        if (!this.batches.has('redLight')) this.batches.set('redLight', []);
        this.batches.get('redLight').push(ag);
        const pg = new THREE.BoxGeometry(0.2, 4, 0.2); pg.translate(x, h + (o.yBase || 0), z);
        if (!this.batches.has('dark')) this.batches.set('dark', []);
        this.batches.get('dark').push(pg);
      }
      placed++;
    }
    for (const [seed, geos] of geosByTex) {
      const mat = new THREE.MeshBasicMaterial({ map: textures.windows(seed, 0.3 + seed * 0.05), color: 0xc8c0e0 });
      const mesh = new THREE.Mesh(mergeGeometries(geos), mat);
      mesh.matrixAutoUpdate = false; this.root.add(mesh);
    }
    // enseignes géantes lointaines
    if (o.billboards) for (const b of o.billboards) this.b_sign(b);
  }
}
