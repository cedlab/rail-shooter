// Armes en vue subjective (5 modèles) + élément de couvert, rendus dans une scène superposée
import * as THREE from 'three';
import { textures } from './textures.js';
import { damp, lerp } from './util.js';

const L = (c) => new THREE.MeshLambertMaterial({ color: c });
const B = (c) => new THREE.MeshBasicMaterial({ color: c });
const M = {
  dark: L(0x2a2d36), grey: L(0x7a8496), orange: L(0xff7a1a), black: L(0x111216), glove: L(0x3b4a6a), sleeve: L(0x2e3b58),
  navy: L(0x2b3a55), yellow: L(0xffc81a), wood: L(0x7a4a22), olive: L(0x3f5a2a), green: L(0x2a3a2a), red: L(0xd02020),
  lens: B(0x40ff70), pink: B(0xff2bd6),
};
function box(parent, w, h, d, mat, x, y, z, rx = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.rotation.x = rx; parent.add(m); return m;
}
function cyl(parent, r, len, mat, x, y, z, seg = 12) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg), mat); m.rotation.x = Math.PI / 2; m.position.set(x, y, z); parent.add(m); return m;
}
function hand(g) {
  box(g, 0.09, 0.09, 0.12, M.glove, 0.005, -0.12, 0.13, 0.25);
  box(g, 0.1, 0.12, 0.3, M.sleeve, 0.01, -0.17, 0.32, 0.5);
}

/** Construit les 5 armes. Chaque entrée : groupe, partie mobile (culasse/pompe), position de l'éclair */
function buildModels() {
  const out = {};
  // ---- BLASTER (pistolet arcade)
  {
    const g = new THREE.Group(); const slide = new THREE.Group(); g.add(slide);
    box(slide, 0.075, 0.075, 0.36, M.grey, 0, 0.04, -0.06);
    box(slide, 0.08, 0.02, 0.3, M.dark, 0, 0.085, -0.05);
    box(slide, 0.02, 0.03, 0.02, M.orange, 0, 0.1, -0.2); box(slide, 0.05, 0.025, 0.02, M.orange, 0, 0.1, 0.1);
    box(g, 0.07, 0.055, 0.32, M.dark, 0, -0.02, -0.04);
    box(g, 0.065, 0.17, 0.08, M.black, 0, -0.11, 0.08, 0.25); box(g, 0.068, 0.03, 0.085, M.orange, 0, -0.16, 0.095, 0.25);
    cyl(slide, 0.018, 0.05, M.black, 0, 0.04, -0.25, 10);
    hand(g);
    out.blaster = { group: g, moving: slide, flash: [0, 0.04, -0.33], flashSize: 0.22, scale: 0.72, base: [0.16, -0.155, -0.48], ads: [0, -0.088, -0.36], kick: 0.06 };
  }
  // ---- SULFATEUSE (mitraillette)
  {
    const g = new THREE.Group(); const bolt = new THREE.Group(); g.add(bolt);
    box(g, 0.08, 0.1, 0.42, M.navy, 0, 0.02, -0.06);
    box(g, 0.082, 0.02, 0.3, M.yellow, 0, 0.06, -0.06);
    box(g, 0.055, 0.055, 0.16, M.dark, 0, 0.03, -0.34);
    for (let i = 0; i < 4; i++) box(g, 0.058, 0.012, 0.012, M.black, 0, 0.055, -0.29 - i * 0.03);
    box(g, 0.05, 0.2, 0.07, M.black, 0, -0.14, -0.1, -0.15);
    box(g, 0.06, 0.15, 0.07, M.black, 0, -0.1, 0.11, 0.25);
    box(g, 0.045, 0.06, 0.2, M.dark, 0, 0.0, 0.26);
    box(bolt, 0.03, 0.03, 0.06, M.grey, 0.045, 0.04, 0.02);
    hand(g);
    out.smg = { group: g, moving: bolt, flash: [0, 0.03, -0.45], flashSize: 0.18, scale: 0.72, base: [0.15, -0.15, -0.46], ads: [0, -0.1, -0.34], kick: 0.03 };
  }
  // ---- FUSIL À POMPE (double canon + pompe en bois)
  {
    const g = new THREE.Group(); const pump = new THREE.Group(); g.add(pump);
    cyl(g, 0.022, 0.6, M.dark, -0.024, 0.035, -0.24); cyl(g, 0.022, 0.6, M.dark, 0.024, 0.035, -0.24);
    box(g, 0.1, 0.1, 0.18, M.grey, 0, 0.02, 0.06);
    box(g, 0.102, 0.02, 0.18, M.orange, 0, 0.075, 0.06);
    box(pump, 0.1, 0.065, 0.17, M.wood, 0, -0.025, -0.22);
    box(g, 0.075, 0.11, 0.26, M.wood, 0, -0.05, 0.27, 0.15);
    box(g, 0.06, 0.13, 0.07, M.black, 0, -0.08, 0.12, 0.3);
    hand(g);
    out.shotgun = { group: g, moving: pump, flash: [0, 0.035, -0.56], flashSize: 0.34, scale: 0.7, base: [0.15, -0.15, -0.46], ads: [0, -0.1, -0.34], kick: 0.1, pump: true };
  }
  // ---- SNIPER (long canon + lunette)
  {
    const g = new THREE.Group(); const bolt = new THREE.Group(); g.add(bolt);
    cyl(g, 0.016, 0.72, M.black, 0, 0.03, -0.36, 10);
    box(g, 0.07, 0.085, 0.36, M.green, 0, 0.01, 0.0);
    cyl(g, 0.032, 0.24, M.dark, 0, 0.1, -0.02, 14);
    cyl(g, 0.028, 0.01, M.lens, 0, 0.1, -0.145, 14); cyl(g, 0.028, 0.01, M.black, 0, 0.1, 0.105, 14);
    box(g, 0.02, 0.05, 0.02, M.dark, 0, 0.06, -0.08); box(g, 0.02, 0.05, 0.02, M.dark, 0, 0.06, 0.05);
    box(g, 0.06, 0.12, 0.26, M.green, 0, -0.04, 0.29, 0.1);
    box(g, 0.055, 0.14, 0.07, M.black, 0, -0.09, 0.12, 0.3);
    box(bolt, 0.06, 0.018, 0.018, M.grey, 0.05, 0.05, 0.08);
    hand(g);
    out.sniper = { group: g, moving: bolt, flash: [0, 0.03, -0.74], flashSize: 0.26, scale: 0.7, base: [0.15, -0.15, -0.46], ads: [0, -0.1, -0.3], kick: 0.08, scope: true };
  }
  // ---- LANCE-ROQUETTES (tube sur l'épaule)
  {
    const g = new THREE.Group(); const tip = new THREE.Group(); g.add(tip);
    cyl(g, 0.075, 0.8, M.olive, 0, 0.0, -0.12, 16);
    cyl(g, 0.085, 0.06, M.orange, 0, 0.0, -0.5, 16); cyl(g, 0.085, 0.06, M.dark, 0, 0.0, 0.27, 16);
    box(g, 0.05, 0.13, 0.07, M.black, 0, -0.12, 0.02, 0.2); box(g, 0.05, 0.12, 0.06, M.black, 0, -0.11, -0.22, 0.1);
    box(g, 0.03, 0.06, 0.08, M.dark, -0.07, 0.08, -0.15); box(g, 0.016, 0.016, 0.016, M.pink, -0.07, 0.115, -0.15);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.16, 12), M.red); cone.rotation.x = -Math.PI / 2; cone.position.set(0, 0, -0.56); tip.add(cone);
    hand(g);
    out.rocket = { group: g, moving: tip, flash: [0, 0, -0.6], flashSize: 0.5, scale: 0.75, base: [0.2, -0.13, -0.5], ads: [0.06, -0.1, -0.42], kick: 0.12, rocketTip: tip };
  }
  return out;
}

export class Viewmodel {
  constructor() {
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(50, 1, 0.01, 10);
    this.scene.add(new THREE.HemisphereLight(0xc8d8ff, 0x302030, 2.2));
    const dl = new THREE.DirectionalLight(0xfff0d0, 2.2); dl.position.set(1, 2, 1); this.scene.add(dl);

    this.models = buildModels();
    for (const m of Object.values(this.models)) {
      m.group.scale.setScalar(m.scale); m.group.visible = false; this.scene.add(m.group);
      m.base = new THREE.Vector3(...m.base); m.ads = new THREE.Vector3(...m.ads);
      m.movingZ = m.moving.position.z;
    }
    // éclair de bouche (déplacé sur l'arme active)
    this.flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: textures.flash(), color: 0xffe0a0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.flash.visible = false;
    this.flashT = 0;
    this.current = null; this.setWeapon('blaster', true);

    // élément de couvert (muret de caisses) qui monte devant la caméra
    const cover = new THREE.Group(); this.cover = cover; this.scene.add(cover);
    const crateMat = new THREE.MeshLambertMaterial({ map: textures.crate() });
    const metal = new THREE.MeshLambertMaterial({ map: textures.metalCrate() });
    const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 0.5), crateMat); c1.position.set(-0.45, 0, 0); c1.rotation.y = 0.08; cover.add(c1);
    const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.75, 0.5), metal); c2.position.set(0.42, -0.06, 0.05); c2.rotation.y = -0.1; cover.add(c2);
    cover.position.set(0, -1.2, -0.75); cover.visible = false;

    // grenade (animation de lancer)
    this.nade = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), L(0x3aa04a)); this.nade.visible = false; this.scene.add(this.nade);

    this.recoil = 0; this.throwT = 0; this.ads = 0; this.switchT = 0; this.pumpT = 0;
  }

  get gun() { return this.current.group; }

  /** Change d'arme : l'ancienne descend, la nouvelle remonte */
  setWeapon(id, instant = false) {
    if (instant || !this.current) {
      if (this.current) this.current.group.visible = false;
      this.current = this.models[id]; this.current.group.visible = true;
      this.current.group.add(this.flash); this.flash.position.set(...this.current.flash);
      this.switchT = 0; this.nextId = null;
      return;
    }
    this.nextId = id; this.switchT = 0.4;
  }

  setAspect(a) { this.camera.aspect = a; this.camera.updateProjectionMatrix(); }

  fire() {
    this.recoil = 1; this.flashT = 0.05; this.flash.visible = true; this.flash.material.rotation = Math.random() * 6;
    const s = this.current.flashSize; this.flash.scale.set(s, s, 1);
    if (this.current.pump || this.current.scope) this.pumpT = 0.45;
  }
  throwNade() { this.throwT = 0.5; }

  update(dt, { ads, cover, reloadK, moving, time, sway, scoped, loaded }) {
    this.ads = damp(this.ads, ads ? 1 : 0, 14, dt);
    this.recoil = damp(this.recoil, 0, 18, dt);
    this.flashT -= dt; if (this.flashT <= 0) this.flash.visible = false;
    // changement d'arme : à mi-course on échange les modèles
    let sw = 0;
    if (this.switchT > 0) {
      this.switchT -= dt;
      if (this.nextId && this.switchT <= 0.2) this.setWeapon(this.nextId, true), this.switchT = 0.2;
      sw = Math.sin(Math.max(0, this.switchT) / 0.4 * Math.PI);
    }
    const W = this.current, g = W.group;
    const p = W.base.clone().lerp(W.ads, this.ads);
    const bobA = moving ? 1 : 0.15;
    p.x += Math.sin(time * 7) * 0.008 * bobA * (1 - this.ads);
    p.y += Math.abs(Math.cos(time * 7)) * 0.01 * bobA * (1 - this.ads);
    p.x += sway.x * 0.02; p.y += sway.y * 0.02;
    p.z += this.recoil * W.kick; p.y += this.recoil * 0.015;
    const rk = Math.sin(Math.min(1, reloadK) * Math.PI);
    p.y -= rk * 0.18; p.x -= rk * 0.03;
    p.y -= cover * 0.25;
    p.y -= sw * 0.3;
    if (this.throwT > 0) {
      this.throwT -= dt; const k = 1 - this.throwT / 0.5;
      p.y -= Math.sin(k * Math.PI) * 0.2;
      this.nade.visible = k < 0.6;
      this.nade.position.set(-0.2 + k * 0.1, -0.25 + Math.sin(k * Math.PI) * 0.3, -0.5 - k * 0.6);
    } else this.nade.visible = false;
    g.position.copy(p);
    g.rotation.set(this.recoil * 0.25 * (W.kick > 0.09 ? 1.6 : 1) + rk * 0.9 + sw * 0.6, rk * 0.6 - sway.x * 0.05 + 0.05 * (1 - this.ads), rk * 0.4);
    // pompe / culasse qui recule après le tir
    if (this.pumpT > 0) this.pumpT -= dt;
    const pk = this.pumpT > 0 ? Math.sin((1 - this.pumpT / 0.45) * Math.PI) : 0;
    W.moving.position.z = W.movingZ + (W.pump ? pk * 0.09 : W.scope ? pk * 0.05 : this.recoil * 0.04);
    if (W.rocketTip) W.rocketTip.visible = !!loaded;
    // lunette du sniper : on cache l'arme quand on regarde dedans
    g.visible = !(scoped && this.ads > 0.6);

    const c = this.cover;
    c.visible = cover > 0.01;
    c.position.y = lerp(-1.3, -0.52, cover);
  }
}
