// Ennemis (robots, drones), otages, objets bonus, barils explosifs, missiles
import * as THREE from 'three';
import { clamp, lerp, rand, easeInOut, v3, DEG } from './util.js';
import { labelTexture, textures } from './textures.js';

// ------------------------------------------------------------------ matériaux partagés
const L = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, ...o });
const B = (c, o = {}) => new THREE.MeshBasicMaterial({ color: c, ...o });
export const MAT = {
  gruntBody: L(0x6c7f9c), gruntDark: L(0x2b3240), gruntAccent: L(0xff7a1a), visor: B(0xff3020),
  sniperBody: L(0x30343f), sniperDark: L(0x15171c), sniperAccent: B(0x40ff70), sniperVisor: B(0x40ff70),
  heavyBody: L(0xa8323a), heavyDark: L(0x31222a), core: B(0x40e8ff),
  droneBody: L(0x404a5a), droneRing: L(0xffc21a), eye: B(0xff2040),
  hostBody: L(0xe8ecf2), hostVest: L(0xffd21a), hostFace: B(0x44ffcc), hostDark: L(0x4a5060),
  gun: L(0x22252c), flash: B(0xffffff),
  barrel: L(0xd02020), barrelBand: L(0xffcc00),
  life: B(0xff3a6a), grenade: L(0x3aa04a), bonus: B(0xffd020),
  missile: L(0xdddddd), missileTip: B(0xff3020),
};
const G = {
  box: new THREE.BoxGeometry(1, 1, 1),
  sphere: new THREE.SphereGeometry(1, 14, 10),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 12),
  torus: new THREE.TorusGeometry(1, 0.12, 6, 20),
  octa: new THREE.OctahedronGeometry(1, 0),
  ring: new THREE.RingGeometry(0.86, 1, 48),
  ringThin: new THREE.RingGeometry(0.96, 1, 48),
};
G.torus.rotateX(Math.PI / 2);

function part(parent, geo, mat, sx, sy, sz, x, y, z, partName = 'body') {
  const m = new THREE.Mesh(geo, mat);
  m.scale.set(sx, sy, sz); m.position.set(x, y, z);
  m.userData.part = partName; m.userData.baseMat = mat;
  parent.add(m);
  return m;
}

// ------------------------------------------------------------------ définition des types
export const TYPES = {
  grunt: { hp: 1, delay: 2.8, points: 100, size: 1, radius: 0.5, chest: 1.3 },
  heavy: { hp: 6, delay: 3.2, points: 300, size: 1.3, radius: 0.75, chest: 1.65 },
  drone: { hp: 1, delay: 2.6, points: 150, size: 1, radius: 0.5, chest: 0 },
  // tireur d'élite : noir et vert, se met en position loin et tire plus vite
  sniper: { hp: 1, delay: 2.2, points: 200, size: 1, radius: 0.5, chest: 1.3 },
};

function buildRobot(kind) {
  const g = new THREE.Group();
  const heavy = kind === 'heavy';
  const sniper = kind === 'sniper';
  const body = heavy ? MAT.heavyBody : sniper ? MAT.sniperBody : MAT.gruntBody;
  const dark = heavy ? MAT.heavyDark : sniper ? MAT.sniperDark : MAT.gruntDark;
  const accent = sniper ? MAT.sniperAccent : MAT.gruntAccent, visor = sniper ? MAT.sniperVisor : MAT.visor;
  const meshes = [];
  const add = (...a) => { const m = part(...a); meshes.push(m); return m; };
  const rig = { root: g };
  // jambes (pivots aux hanches)
  for (const s of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(s * 0.17, 0.88, 0); g.add(hip);
    add(hip, G.box, dark, 0.2, 0.46, 0.24, 0, -0.22, 0);
    add(hip, G.box, body, 0.22, 0.42, 0.26, 0, -0.62, 0);
    add(hip, G.box, dark, 0.26, 0.1, 0.36, 0, -0.84, 0.05);
    rig[s < 0 ? 'legL' : 'legR'] = hip;
  }
  add(g, G.box, dark, 0.5, 0.18, 0.3, 0, 0.94, 0);
  const torso = new THREE.Group(); torso.position.set(0, 1.0, 0); g.add(torso); rig.torso = torso;
  if (heavy) {
    add(torso, G.box, body, 0.95, 0.75, 0.55, 0, 0.42, 0);
    add(torso, G.box, dark, 1.15, 0.22, 0.6, 0, 0.78, 0);
    const core = add(torso, G.sphere, MAT.core, 0.17, 0.17, 0.1, 0, 0.42, 0.28, 'weak'); rig.core = core;
    add(torso, G.box, MAT.gruntAccent, 0.4, 0.06, 0.05, 0, 0.18, 0.28);
  } else {
    add(torso, G.box, body, 0.62, 0.6, 0.38, 0, 0.32, 0);
    add(torso, G.box, accent, 0.5, 0.07, 0.03, 0, 0.42, 0.2);
    add(torso, G.box, dark, 0.7, 0.14, 0.42, 0, 0.6, 0);
  }
  // tête
  const head = new THREE.Group(); head.position.set(0, heavy ? 0.98 : 0.8, 0); torso.add(head); rig.head = head;
  const hs = heavy ? 0.85 : 1;
  add(head, G.box, body, 0.36 * hs, 0.32 * hs, 0.34 * hs, 0, 0.12, 0, heavy ? 'body' : 'weak');
  add(head, G.box, visor, 0.3 * hs, 0.08, 0.04, 0, 0.14, 0.17 * hs, heavy ? 'body' : 'weak');
  add(head, G.box, dark, 0.03, 0.22, 0.03, 0.12, 0.38, 0, heavy ? 'body' : 'weak');
  // bras (pivots aux épaules)
  const sw = heavy ? 0.62 : 0.42;
  for (const s of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(s * sw, 0.55, 0); torso.add(sh);
    add(sh, G.box, dark, 0.2, 0.2, 0.24, 0, 0.02, 0);
    add(sh, G.box, body, 0.14, 0.5, 0.14, 0, -0.27, 0);
    if (s > 0) {
      // l'arme prolonge l'avant-bras (axe -Y local), elle pointe vers l'avant quand le bras se lève
      add(sh, G.box, MAT.gun, 0.13, heavy ? 0.62 : 0.42, 0.17, 0, heavy ? -0.78 : -0.68, 0.06);
      if (sniper) add(sh, G.box, MAT.gun, 0.06, 0.5, 0.06, 0, -1.1, 0.06); // long canon
      if (heavy) add(sh, G.cyl, MAT.gun, 0.07, 0.35, 0.07, 0, -1.2, 0.06);
      const tip = new THREE.Object3D(); tip.position.set(0, heavy ? -1.4 : -0.92, 0.06); sh.add(tip); rig.muzzle = tip;
      rig.armR = sh;
    } else rig.armL = sh;
  }
  if (heavy) g.scale.setScalar(1.25);
  return { group: g, meshes, rig };
}

function buildDrone() {
  const g = new THREE.Group(); const meshes = []; const rig = { root: g };
  const add = (...a) => { const m = part(...a); meshes.push(m); return m; };
  add(g, G.sphere, MAT.droneBody, 0.5, 0.3, 0.5, 0, 0, 0);
  add(g, G.torus, MAT.droneRing, 0.62, 0.62, 0.62, 0, 0, 0);
  add(g, G.sphere, MAT.eye, 0.17, 0.17, 0.12, 0, -0.02, 0.44, 'weak');
  add(g, G.box, MAT.gun, 0.08, 0.08, 0.4, 0, -0.25, 0.2);
  const rot = [];
  for (const s of [-1, 1]) {
    add(g, G.box, MAT.droneBody, 0.5, 0.06, 0.08, s * 0.7, 0.1, 0);
    const r = add(g, G.box, MAT.gruntDark, 0.6, 0.02, 0.08, s * 0.95, 0.18, 0); rot.push(r);
  }
  rig.rotors = rot;
  const tip = new THREE.Object3D(); tip.position.set(0, -0.25, 0.42); g.add(tip); rig.muzzle = tip;
  return { group: g, meshes, rig };
}

function buildHostage() {
  const g = new THREE.Group(); const meshes = []; const rig = { root: g };
  const add = (...a) => { const m = part(...a); meshes.push(m); return m; };
  for (const s of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(s * 0.13, 0.82, 0); g.add(hip);
    add(hip, G.cyl, MAT.hostDark, 0.09, 0.8, 0.09, 0, -0.4, 0);
    rig[s < 0 ? 'legL' : 'legR'] = hip;
  }
  add(g, G.cyl, MAT.hostBody, 0.24, 0.62, 0.2, 0, 1.15, 0);
  add(g, G.box, MAT.hostVest, 0.5, 0.42, 0.42, 0, 1.2, 0);
  add(g, G.sphere, MAT.hostBody, 0.22, 0.24, 0.22, 0, 1.68, 0);
  add(g, G.box, MAT.hostFace, 0.26, 0.12, 0.05, 0, 1.7, 0.19);
  for (const s of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(s * 0.3, 1.4, 0); g.add(sh);
    add(sh, G.cyl, MAT.hostBody, 0.06, 0.55, 0.06, 0, 0.27, 0);
    add(sh, G.sphere, MAT.hostBody, 0.08, 0.08, 0.08, 0, 0.58, 0);
    sh.rotation.z = s * -0.35;
    rig[s < 0 ? 'armL' : 'armR'] = sh;
  }
  const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: labelTexture('OTAGE', '#44ff77'), depthTest: false, transparent: true }));
  label.position.set(0, 2.35, 0); label.scale.set(1.1, 0.28, 1); label.renderOrder = 20; g.add(label);
  rig.label = label;
  for (const m of meshes) m.userData.part = 'hostage';
  return { group: g, meshes, rig };
}

// ------------------------------------------------------------------ classe de base
class Entity {
  constructor(game) { this.game = game; this.alive = true; this.removed = false; this.flashT = 0; this.meshes = []; }
  setupHits() { for (const m of this.meshes) { m.userData.ent = this; } }
  hitTargets() { return this.meshes; }
  flash() {
    this.flashT = 0.07;
    for (const m of this.meshes) m.material = MAT.flash;
  }
  updateFlash(dt) {
    if (this.flashT > 0) { this.flashT -= dt; if (this.flashT <= 0) for (const m of this.meshes) m.material = m.userData.baseMat; }
  }
  remove() {
    if (this.removed) return; this.removed = true; this.alive = false;
    this.group.removeFromParent();
    if (this.ring) this.ring.removeFromParent();
  }
}

// ------------------------------------------------------------------ ennemi
export class Enemy extends Entity {
  constructor(game, def, diff = 1) {
    super(game);
    this.def = def; this.kind = def.type; this.isEnemy = true;
    this.T = TYPES[this.kind];
    const built = this.kind === 'drone' ? buildDrone() : buildRobot(this.kind);
    this.group = built.group; this.meshes = built.meshes; this.rig = built.rig;
    this.hp = def.hp || this.T.hp;
    this.pos = v3(def.pos); this.from = def.from ? v3(def.from) : null;
    this.entry = def.entry || (this.kind === 'drone' ? 'fly' : 'appear');
    this.state = 'enter'; this.t = 0; this.activeT = 0;
    this.attackDur = (def.delay || this.T.delay) * diff; this.attackT = 0;
    this.firstAttack = true;
    this.floor = def.floor ?? (this.kind === 'drone' ? (game.zoneFloor || 0) : this.pos.y);
    this.phase = Math.random() * 10;
    this.anchor = this.pos.clone();
    this.setupHits();
    game.scene.add(this.group);
    // cercle d'alerte
    this.ringMat = new THREE.MeshBasicMaterial({ color: 0xffe030, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide });
    this.ring = new THREE.Mesh(G.ring, this.ringMat); this.ring.renderOrder = 30; this.ring.visible = false;
    game.scene.add(this.ring);
    this.startEntry();
  }

  startEntry() {
    const g = this.group;
    const e = this.entry;
    if (e === 'popup') { g.position.copy(this.pos); g.position.y -= 1.4 * this.T.size; this.enterDur = 0.38; }
    else if (e === 'step') { g.position.copy(this.from); this.enterDur = 0.5; }
    else if (e === 'walk') {
      g.position.copy(this.from); this.enterDur = this.from.distanceTo(this.pos) / (this.def.speed || 2.6) + (this.def.door ? 0.5 : 0);
      if (this.def.door) this.game.openDoor(this.def.door);
    } else if (e === 'drop') { g.position.copy(this.from); this.enterDur = 0.55 + Math.sqrt(Math.max(0, this.from.y - this.pos.y)) * 0.18; }
    else if (e === 'fly') { g.position.copy(this.from || this.pos.clone().add(new THREE.Vector3(0, 8, -10))); this.from = g.position.clone(); this.enterDur = this.def.dur || 1.6; }
    else { g.position.copy(this.pos); this.enterDur = 0.25; g.scale.setScalar(0.01); this.game.effects.burst(this.pos.clone().setY(this.pos.y + 1), null, 12, 0x60e0ff, 4); }
    this.faceCamera(1);
  }

  get chestPos() {
    this._cp = this._cp || new THREE.Vector3();
    this._cp.copy(this.group.position); this._cp.y += this.kind === 'drone' ? 0 : this.T.chest * (this.kind === 'heavy' ? 1.25 : 1) * 0.92;
    return this._cp;
  }
  get aimPoint() { // centre visé par l'aide à la visée
    return this.chestPos;
  }
  get isActive() { return this.state === 'active'; }

  faceCamera(k) {
    const c = this.game.camera.position, p = this.group.position;
    const yaw = Math.atan2(c.x - p.x, c.z - p.z);
    let d = yaw - this.group.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d));
    this.group.rotation.y += d * k;
  }

  update(dt) {
    if (!this.alive) return;
    this.updateFlash(dt);
    this.t += dt;
    const g = this.group, r = this.rig;
    if (this.state === 'enter') {
      const k = clamp(this.t / this.enterDur, 0, 1);
      const e = this.entry;
      if (e === 'popup') { g.position.y = lerp(this.pos.y - 1.4 * this.T.size, this.pos.y, easeInOut(k)); }
      else if (e === 'step') { g.position.lerpVectors(this.from, this.pos, easeInOut(k)); this.walkAnim(k * 4); }
      else if (e === 'walk') {
        const wait = this.def.door ? 0.5 : 0;
        const kk = clamp((this.t - wait) / (this.enterDur - wait), 0, 1);
        g.position.lerpVectors(this.from, this.pos, kk); this.walkAnim(this.t * 2.2);
        const dir = this.pos.clone().sub(this.from); g.rotation.y = Math.atan2(dir.x, dir.z);
      } else if (e === 'drop') {
        g.position.lerpVectors(this.from, this.pos, k);
        g.position.y = lerp(this.from.y, this.pos.y, k * k) + Math.sin(k * Math.PI) * 1.2;
        if (r.legL) { r.legL.rotation.x = -0.6; r.legR.rotation.x = 0.4; }
      } else if (e === 'fly') { g.position.lerpVectors(this.from, this.pos, easeInOut(k)); }
      else { g.scale.setScalar(Math.max(0.01, k) * (this.kind === 'heavy' ? 1.25 : 1)); }
      if (e !== 'walk') this.faceCamera(Math.min(1, dt * 8));
      if (k >= 1 && this.t >= this.enterDur) {
        if (e === 'drop') { this.game.effects.burst(this.pos, new THREE.Vector3(0, 1, 0), 10, 0xb0b0b0, 3); this.game.audio.play('wall'); }
        this.state = 'active'; this.t = 0; this.attackT = 0;
        g.position.copy(this.pos);
        if (r.legL) { r.legL.rotation.x = 0; r.legR.rotation.x = 0; }
      }
      if (this.kind === 'drone') this.spinRotors(dt);
      return;
    }
    if (this.state !== 'active') return;
    this.activeT += dt;
    this.faceCamera(Math.min(1, dt * 6));
    // animation de veille / déplacements
    if (this.kind === 'drone') {
      this.spinRotors(dt);
      const a = this.def.drift ?? 1.2;
      g.position.set(this.anchor.x + Math.sin(this.activeT * 0.9 + this.phase) * a, this.anchor.y + Math.sin(this.activeT * 2.1 + this.phase) * 0.25, this.anchor.z + Math.cos(this.activeT * 0.7 + this.phase) * a * 0.4);
      g.rotation.z = Math.sin(this.activeT * 0.9 + this.phase) * 0.2;
    } else {
      if (this.def.strafe) {
        const x = Math.sin(this.activeT * 1.3 + this.phase) * this.def.strafe;
        g.position.copy(this.anchor); g.position.x += x;
        this.walkAnim(this.activeT * 2.6);
      }
      r.torso.position.y = 1.0 + Math.sin(this.activeT * 3 + this.phase) * 0.015;
      // bras armé pointé vers le joueur
      const aim = clamp(this.attackT / this.attackDur, 0, 1);
      r.armR.rotation.x = lerp(-1.1, -1.5, aim);
      r.armL.rotation.x = -0.2 + Math.sin(this.activeT * 2) * 0.05;
      r.head.rotation.x = Math.sin(this.activeT * 1.7 + this.phase) * 0.05;
    }
    // attaque : cercle qui se resserre
    this.attackT += dt;
    const k = clamp(this.attackT / this.attackDur, 0, 1);
    const ring = this.ring;
    ring.visible = true;
    ring.position.copy(this.chestPos);
    ring.quaternion.copy(this.game.camera.quaternion);
    const s = lerp(2.4, 0.5, k) * (this.kind === 'heavy' ? 1.3 : 1);
    ring.scale.setScalar(s);
    const col = this.ringMat.color;
    if (k < 0.5) col.setRGB(1, 0.9, 0.15); else if (k < 0.8) col.setRGB(1, 0.55, 0.05); else col.setRGB(1, 0.1, 0.1);
    this.ringMat.opacity = k > 0.8 ? (Math.sin(this.attackT * 40) > 0 ? 1 : 0.3) : 0.9;
    if (k > 0.75 && !this.warned) { this.warned = true; this.game.audio.play('warn'); }
    if (k >= 1) this.fire();
  }

  spinRotors(dt) { for (const r of this.rig.rotors) r.rotation.y += dt * 40; }

  walkAnim(t) {
    const r = this.rig; if (!r.legL) return;
    const s = Math.sin(t * Math.PI * 2) * 0.5;
    r.legL.rotation.x = s; r.legR.rotation.x = -s;
  }

  fire() {
    const mp = new THREE.Vector3(); this.rig.muzzle.getWorldPosition(mp);
    this.game.effects.muzzle(mp, 0.9, 0xff8060);
    this.game.enemyFire(this, mp);
    this.attackT = 0; this.warned = false;
    this.attackDur = Math.max(1.5, this.attackDur * 0.85);
    this.firstAttack = false;
  }

  /** Retourne { killed, weak, points } */
  hit(part, dmg, point) {
    if (!this.alive) return null;
    const weak = part === 'weak';
    if (this.state === 'enter' && this.entry === 'popup' && this.t < 0.1) { /* touché quand même */ }
    this.hp -= weak ? dmg * 3 : dmg;
    this.flash();
    if (this.hp <= 0) { this.die(point); return { killed: true, weak, points: this.T.points, kind: this.kind, aliveTime: this.activeT, attackDur: this.attackDur }; }
    return { killed: false, weak, points: 10 };
  }

  die(point, force = 6) {
    this.alive = false; this.state = 'dead';
    this.ring.visible = false; this.ring.removeFromParent();
    const fx = this.game.effects;
    const c = this.chestPos.clone();
    fx.burst(c, null, 26, 0xffc040, 8, 1);
    fx.pieces(c, 10, [0x8a94a6, 0xff7a1a, 0x2b3240, 0xffd040], 0.12, 6, this.floor);
    fx.smoke(c, 1.2);
    // les parties du robot volent en éclats
    for (const m of this.meshes) m.material = m.userData.baseMat;
    fx.scatter(this.meshes.filter((m, i) => i % 2 === 0 || this.kind === 'drone'), point || c, force, this.floor);
    this.game.audio.play('robotDie');
    this.group.removeFromParent();
    this.removed = true;
  }
}

// ------------------------------------------------------------------ otage
export class Hostage extends Entity {
  constructor(game, def) {
    super(game);
    this.def = def; this.isHostage = true; this.kind = 'hostage';
    const b = buildHostage(); this.group = b.group; this.meshes = b.meshes; this.rig = b.rig;
    this.path = def.path.map(v3);
    this.speed = def.speed || 2.4; this.seg = 0; this.segT = 0; this.wait = def.wait || 0;
    this.group.position.copy(this.path[0]);
    this.state = 'run'; this.t = 0;
    this.setupHits(); game.scene.add(this.group);
  }
  get chestPos() { this._cp = this._cp || new THREE.Vector3(); return this._cp.copy(this.group.position).setY(this.group.position.y + 1.2); }
  get aimPoint() { return this.chestPos; }
  update(dt) {
    if (this.removed) return;
    this.updateFlash(dt); this.t += dt;
    const g = this.group, r = this.rig;
    if (this.state === 'run') {
      if (this.t < this.wait) { r.armL.rotation.z = 0.35 + Math.sin(this.t * 12) * 0.25; r.armR.rotation.z = -0.35 - Math.sin(this.t * 12) * 0.25; return; }
      const a = this.path[this.seg], b = this.path[this.seg + 1];
      const len = a.distanceTo(b);
      this.segT += (dt * this.speed) / Math.max(0.01, len);
      g.position.lerpVectors(a, b, Math.min(1, this.segT));
      g.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
      const s = Math.sin(this.t * 14) * 0.6; r.legL.rotation.x = s; r.legR.rotation.x = -s;
      r.armL.rotation.z = 0.35 + Math.sin(this.t * 14) * 0.2; r.armR.rotation.z = -0.35 - Math.sin(this.t * 14) * 0.2;
      g.position.y += Math.abs(Math.sin(this.t * 14)) * 0.05;
      if (this.segT >= 1) {
        this.seg++; this.segT = 0;
        if (this.seg >= this.path.length - 1) { this.state = 'saved'; this.t = 0; this.alive = false; this.game.onHostageSaved(this); }
      }
    } else if (this.state === 'saved' || this.state === 'hurt') {
      const k = this.t / 0.6;
      if (this.state === 'hurt') { g.rotation.x = -Math.min(1, this.t * 3) * 1.2; }
      g.scale.setScalar(Math.max(0.01, 1 - k));
      if (k >= 1) this.remove();
    }
  }
  hit(part, dmg, point) {
    if (!this.alive) return null;
    this.alive = false; this.state = 'hurt'; this.t = 0; this.flash();
    this.game.effects.burst(this.chestPos, null, 14, 0x60ffa0, 4);
    return { hostage: true };
  }
}

// ------------------------------------------------------------------ objets (bonus, barils)
export class Item extends Entity {
  constructor(game, def) {
    super(game);
    this.def = def; this.kind = def.type; this.isItem = true;
    const g = new THREE.Group(); this.group = g;
    const add = (...a) => { const m = part(...a); this.meshes.push(m); return m; };
    if (this.kind === 'barrel') {
      add(g, G.cyl, MAT.barrel, 0.42, 1.15, 0.42, 0, 0.58, 0);
      add(g, G.cyl, MAT.barrelBand, 0.44, 0.18, 0.44, 0, 0.75, 0);
      add(g, G.cyl, MAT.gruntDark, 0.3, 0.06, 0.3, 0, 1.17, 0);
    } else {
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: textures.glow(), color: this.kind === 'life' ? 0xff4080 : this.kind === 'grenade' ? 0x60ff80 : 0xffd040, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
      glow.scale.set(1.6, 1.6, 1); g.add(glow);
      if (this.kind === 'life') { add(g, G.octa, MAT.life, 0.32, 0.42, 0.32, 0, 0, 0); }
      else if (this.kind === 'grenade') { add(g, G.sphere, MAT.grenade, 0.25, 0.3, 0.25, 0, 0, 0); add(g, G.box, MAT.gun, 0.12, 0.15, 0.12, 0, 0.3, 0); }
      else { add(g, G.octa, MAT.bonus, 0.35, 0.35, 0.12, 0, 0, 0); }
      const lbl = { life: 'VIE +1', grenade: 'GRENADE', bonus: 'BONUS' }[this.kind];
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: labelTexture(lbl, this.kind === 'life' ? '#ff6090' : this.kind === 'grenade' ? '#60ff80' : '#ffd040'), transparent: true, depthWrite: false }));
      s.position.y = 0.75; s.scale.set(1.0, 0.25, 1); g.add(s);
      // zone de touche plus généreuse
      const hitbox = new THREE.Mesh(G.sphere, new THREE.MeshBasicMaterial({ visible: false }));
      hitbox.scale.setScalar(0.6); hitbox.userData.part = 'body'; hitbox.userData.baseMat = hitbox.material; g.add(hitbox);
      this.hitbox = hitbox;
    }
    g.position.copy(v3(def.pos));
    this.base = g.position.clone(); this.t = Math.random() * 5;
    this.setupHits(); if (this.hitbox) this.hitbox.userData.ent = this;
    game.scene.add(g);
  }
  get chestPos() { return this.group.position; }
  update(dt) {
    if (this.removed) return; this.updateFlash(dt); this.t += dt;
    if (this.kind !== 'barrel') {
      this.group.position.y = this.base.y + Math.sin(this.t * 2.5) * 0.12;
      this.meshes[0].rotation.y += dt * 2.5;
    }
  }
  hitTargets() { return this.hitbox ? [...this.meshes, this.hitbox] : this.meshes; }
  hit() {
    if (!this.alive) return null;
    this.alive = false; this.remove();
    if (this.kind === 'barrel') {
      this.game.explode(this.group.position.clone().setY(this.group.position.y + 0.6), 4.2, 6, 'barrel');
      return { item: 'barrel', points: 50 };
    }
    this.game.effects.burst(this.group.position, null, 20, this.kind === 'life' ? 0xff6090 : 0xffe060, 5);
    return { item: this.kind };
  }
}

// ------------------------------------------------------------------ missile (boss)
export class Missile extends Entity {
  constructor(game, from, target, dur = 3) {
    super(game);
    this.isEnemy = true; this.isMissile = true; this.kind = 'missile';
    const g = new THREE.Group(); this.group = g;
    const add = (...a) => { const m = part(...a); this.meshes.push(m); return m; };
    const b = add(g, G.cyl, MAT.missile, 0.12, 0.7, 0.12, 0, 0, 0); b.rotation.x = Math.PI / 2;
    const tip = add(g, G.sphere, MAT.missileTip, 0.12, 0.12, 0.2, 0, 0, 0.36); void tip;
    for (const s of [-1, 1]) add(g, G.box, MAT.gruntDark, 0.5, 0.03, 0.15, 0, 0, -0.3).rotation.z = s > 0 ? Math.PI / 2 : 0;
    const hitbox = new THREE.Mesh(G.sphere, new THREE.MeshBasicMaterial({ visible: false })); hitbox.scale.setScalar(0.55);
    hitbox.userData.part = 'body'; hitbox.userData.baseMat = hitbox.material; g.add(hitbox); this.hitbox = hitbox;
    const flame = new THREE.Sprite(new THREE.SpriteMaterial({ map: textures.glow(), color: 0xff9030, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
    flame.position.z = -0.5; flame.scale.set(0.7, 0.7, 1); g.add(flame);
    this.from = from.clone(); this.target = target.clone(); this.dur = dur; this.t = 0;
    this.ctrl = from.clone().lerp(target, 0.4).add(new THREE.Vector3(rand(-6, 6), rand(4, 8), 0));
    g.position.copy(from);
    this.setupHits(); hitbox.userData.ent = this;
    game.scene.add(g);
    this.smokeT = 0;
  }
  get chestPos() { return this.group.position; }
  get aimPoint() { return this.group.position; }
  get isActive() { return true; }
  hitTargets() { return [...this.meshes, this.hitbox]; }
  update(dt) {
    if (this.removed) return;
    this.t += dt; const k = Math.min(1, this.t / this.dur);
    const a = this.from, b = this.target, c = this.ctrl;
    const p = new THREE.Vector3(
      (1 - k) * (1 - k) * a.x + 2 * (1 - k) * k * c.x + k * k * b.x,
      (1 - k) * (1 - k) * a.y + 2 * (1 - k) * k * c.y + k * k * b.y,
      (1 - k) * (1 - k) * a.z + 2 * (1 - k) * k * c.z + k * k * b.z);
    this.group.lookAt(p); this.group.position.copy(p);
    this.smokeT -= dt; if (this.smokeT <= 0) { this.smokeT = 0.08; this.game.effects.smoke(p, 0.5); }
    if (k >= 1) {
      this.alive = false; this.remove();
      this.game.missileImpact(this);
    }
  }
  hit() {
    if (!this.alive) return null;
    this.alive = false; this.remove();
    this.game.effects.explosion(this.group.position, 1.6);
    this.game.audio.play('explosion');
    return { killed: true, weak: false, points: 50, kind: 'missile', aliveTime: 0, attackDur: 1 };
  }
}

/** Grenade lancée par le joueur */
export class Grenade {
  constructor(game, from, to) {
    this.game = game; this.alive = true;
    const m = new THREE.Mesh(G.sphere, MAT.grenade); m.scale.setScalar(0.12); this.m = m;
    const l = new THREE.Mesh(G.sphere, B(0xff2020)); l.scale.setScalar(0.4); l.position.y = 1; m.add(l); this.light = l;
    game.scene.add(m);
    this.from = from.clone(); this.to = to.clone();
    const dist = from.distanceTo(to);
    this.dur = clamp(dist / 18, 0.45, 1.1); this.t = 0; this.arc = clamp(dist * 0.18, 1, 5);
  }
  update(dt) {
    if (!this.alive) return;
    this.t += dt; const k = Math.min(1, this.t / this.dur);
    this.m.position.lerpVectors(this.from, this.to, k); this.m.position.y += Math.sin(k * Math.PI) * this.arc;
    this.m.rotation.x += dt * 12; this.light.visible = Math.sin(this.t * 30) > 0;
    if (k >= 1) { this.alive = false; this.m.removeFromParent(); this.game.explode(this.to, 4.8, 8, 'grenade'); }
  }
  remove() { this.alive = false; this.m.removeFromParent(); }
}

export function createPrewarmSet(game) {
  // instancie un exemplaire de chaque modèle pour compiler les shaders à l'avance
  const set = [buildRobot('grunt'), buildRobot('heavy'), buildRobot('sniper'), buildDrone(), buildHostage()];
  return set.map((b) => b.group);
}
void DEG;

/** Roquette tirée par le joueur : vole tout droit et explose au premier contact */
export class Rocket {
  constructor(game, from, dir, w) {
    this.game = game; this.alive = true; this.w = w;
    const g = new THREE.Group();
    const body = new THREE.Mesh(G.cyl, MAT.missile); body.scale.set(0.07, 0.5, 0.07); body.rotation.x = Math.PI / 2; g.add(body);
    const tip = new THREE.Mesh(G.sphere, MAT.missileTip); tip.scale.set(0.07, 0.07, 0.14); tip.position.z = -0.27; g.add(tip);
    const flame = new THREE.Sprite(new THREE.SpriteMaterial({ map: textures.glow(), color: 0xffa040, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
    flame.position.z = 0.32; flame.scale.set(0.6, 0.6, 1); g.add(flame);
    g.position.copy(from); g.lookAt(from.clone().sub(dir)); // l'arrière de la roquette regarde vers le joueur
    game.scene.add(g); this.g = g;
    this.dir = dir.clone().normalize(); this.speed = 42; this.life = 2.5; this.smokeT = 0;
  }
  update(dt) {
    if (!this.alive) return;
    this.life -= dt;
    const step = this.speed * dt;
    const hit = this.game.rayHit(this.g.position, this.dir, step + 0.3);
    if (hit || this.life <= 0) {
      const p = hit ? hit.point.clone().addScaledVector(this.dir, -0.25) : this.g.position.clone();
      this.remove();
      this.game.explode(p, this.w.radius, this.w.blast, 'rocket');
      return;
    }
    this.g.position.addScaledVector(this.dir, step);
    this.smokeT -= dt; if (this.smokeT <= 0) { this.smokeT = 0.035; this.game.effects.smoke(this.g.position, 0.45); }
  }
  remove() { this.alive = false; this.g.removeFromParent(); }
}
