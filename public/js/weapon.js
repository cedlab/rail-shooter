// Arme en vue subjective + élément de couvert, rendus dans une scène superposée
import * as THREE from 'three';
import { textures } from './textures.js';
import { damp, lerp } from './util.js';

export class Viewmodel {
  constructor() {
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(50, 1, 0.01, 10);
    this.scene.add(new THREE.HemisphereLight(0xc8d8ff, 0x302030, 2.2));
    const dl = new THREE.DirectionalLight(0xfff0d0, 2.2); dl.position.set(1, 2, 1); this.scene.add(dl);

    const L = (c) => new THREE.MeshLambertMaterial({ color: c });
    const box = (w, h, d, mat, x, y, z, parent) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); parent.add(m); return m; };
    // pistolet arcade : carcasse grise, détails orange
    const gun = new THREE.Group(); this.gun = gun; this.scene.add(gun); gun.scale.setScalar(0.72);
    const dark = L(0x2a2d36), grey = L(0x7a8496), orange = L(0xff7a1a), black = L(0x111216);
    const slide = new THREE.Group(); gun.add(slide); this.slide = slide;
    box(0.075, 0.075, 0.36, grey, 0, 0.04, -0.06, slide);
    box(0.08, 0.02, 0.3, dark, 0, 0.085, -0.05, slide);
    box(0.02, 0.03, 0.02, orange, 0, 0.1, -0.2, slide); // guidon
    box(0.05, 0.025, 0.02, orange, 0, 0.1, 0.1, slide);
    box(0.07, 0.055, 0.32, dark, 0, -0.02, -0.04, gun);
    const grip = box(0.065, 0.17, 0.08, black, 0, -0.11, 0.08, gun); grip.rotation.x = 0.25;
    box(0.068, 0.03, 0.085, orange, 0, -0.16, 0.095, gun).rotation.x = 0.25;
    box(0.02, 0.05, 0.05, dark, 0, -0.06, 0.0, gun);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.05, 10), black); barrel.rotation.x = Math.PI / 2; barrel.position.set(0, 0.04, -0.25); slide.add(barrel);
    // main gantée simple
    const hand = box(0.09, 0.09, 0.12, L(0x3b4a6a), 0.005, -0.12, 0.13, gun); hand.rotation.x = 0.25;
    box(0.1, 0.12, 0.3, L(0x2e3b58), 0.01, -0.17, 0.32, gun).rotation.x = 0.5;
    // éclair de bouche
    this.flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: textures.flash(), color: 0xffe0a0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.flash.position.set(0, 0.04, -0.33); this.flash.scale.set(0.22, 0.22, 1); this.flash.visible = false; gun.add(this.flash);
    this.flashT = 0;

    // élément de couvert (muret de caisses) qui monte devant la caméra
    const cover = new THREE.Group(); this.cover = cover; this.scene.add(cover);
    const crateMat = new THREE.MeshLambertMaterial({ map: textures.crate() });
    const metal = new THREE.MeshLambertMaterial({ map: textures.metalCrate() });
    const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 0.5), crateMat); c1.position.set(-0.45, 0, 0); c1.rotation.y = 0.08; cover.add(c1);
    const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.75, 0.5), metal); c2.position.set(0.42, -0.06, 0.05); c2.rotation.y = -0.1; cover.add(c2);
    cover.position.set(0, -1.2, -0.75); cover.visible = false;

    // grenade (animation de lancer)
    this.nade = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), L(0x3aa04a)); this.nade.visible = false; this.scene.add(this.nade);

    this.recoil = 0; this.reloadK = 0; this.reloading = false; this.throwT = 0;
    this.ads = 0; this.coverK = 0; this.bob = 0;
    this.base = new THREE.Vector3(0.16, -0.155, -0.48);
    this.adsPos = new THREE.Vector3(0, -0.088, -0.36);
  }

  setAspect(a) { this.camera.aspect = a; this.camera.updateProjectionMatrix(); }

  fire() { this.recoil = 1; this.flashT = 0.05; this.flash.visible = true; this.flash.material.rotation = Math.random() * 6; }
  throwNade() { this.throwT = 0.5; }

  update(dt, { ads, cover, reloadK, moving, time, sway }) {
    this.ads = damp(this.ads, ads ? 1 : 0, 14, dt);
    this.coverK = cover;
    this.recoil = damp(this.recoil, 0, 18, dt);
    this.flashT -= dt; if (this.flashT <= 0) this.flash.visible = false;
    const g = this.gun;
    const p = this.base.clone().lerp(this.adsPos, this.ads);
    // balancement de marche
    const bobA = moving ? 1 : 0.15;
    p.x += Math.sin(time * 7) * 0.008 * bobA * (1 - this.ads);
    p.y += Math.abs(Math.cos(time * 7)) * 0.01 * bobA * (1 - this.ads);
    p.x += sway.x * 0.02; p.y += sway.y * 0.02;
    // recul
    p.z += this.recoil * 0.06; p.y += this.recoil * 0.015;
    // rechargement : l'arme plonge et pivote
    const rk = Math.sin(Math.min(1, reloadK) * Math.PI);
    p.y -= rk * 0.18; p.x -= rk * 0.03;
    // couvert : l'arme s'abaisse
    p.y -= cover * 0.25;
    // lancer de grenade
    if (this.throwT > 0) {
      this.throwT -= dt; const k = 1 - this.throwT / 0.5;
      p.y -= Math.sin(k * Math.PI) * 0.2;
      this.nade.visible = k < 0.6;
      this.nade.position.set(-0.2 + k * 0.1, -0.25 + Math.sin(k * Math.PI) * 0.3, -0.5 - k * 0.6);
    } else this.nade.visible = false;
    g.position.copy(p);
    g.rotation.set(this.recoil * 0.25 + rk * 0.9, rk * 0.6 - sway.x * 0.05 + 0.05 * (1 - this.ads), rk * 0.4);
    this.slide.position.z = this.recoil * 0.04;

    // couvert
    const c = this.cover;
    c.visible = cover > 0.01;
    c.position.y = lerp(-1.3, -0.52, cover);
  }
}
