// Effets visuels : étincelles, pièces détachées, explosions, traçantes, impacts
import * as THREE from 'three';
import { textures } from './textures.js';
import { rand } from './util.js';

const _v = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _c = new THREE.Color();
const UP = new THREE.Vector3(0, 1, 0);

export class Effects {
  constructor(scene) {
    this.scene = scene;
    // ---- étincelles (Points additifs, 1 draw call)
    this.maxSparks = 400;
    const g = new THREE.BufferGeometry();
    this.sPos = new Float32Array(this.maxSparks * 3); this.sCol = new Float32Array(this.maxSparks * 3);
    g.setAttribute('position', new THREE.BufferAttribute(this.sPos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.sCol, 3).setUsage(THREE.DynamicDrawUsage));
    this.sparkMat = new THREE.PointsMaterial({ size: 0.16, vertexColors: true, map: textures.glow(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    this.sparkPts = new THREE.Points(g, this.sparkMat); this.sparkPts.frustumCulled = false; this.sparkPts.renderOrder = 5;
    scene.add(this.sparkPts);
    this.sparks = []; // {p, v, life, max, r,g,b, grav}
    for (let i = 0; i < this.maxSparks; i++) this.sparks.push({ p: new THREE.Vector3(), v: new THREE.Vector3(), life: 0, max: 1, r: 1, g: 1, b: 1, grav: 9 });
    this.sparkHead = 0;

    // ---- débris (InstancedMesh de petites pièces mécaniques)
    this.maxDebris = 160;
    const dg = new THREE.BoxGeometry(1, 1, 1);
    this.debrisMesh = new THREE.InstancedMesh(dg, new THREE.MeshLambertMaterial({ color: 0xffffff }), this.maxDebris);
    this.debrisMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.debrisMesh.frustumCulled = false; this.debrisMesh.count = 0;
    this.debrisMesh.setColorAt(0, _c.set(0xffffff)); this.debrisMesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    scene.add(this.debrisMesh);
    this.debris = [];
    for (let i = 0; i < this.maxDebris; i++) this.debris.push({ p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Euler(), w: new THREE.Vector3(), s: new THREE.Vector3(1, 1, 1), life: 0, floor: 0, color: new THREE.Color() });
    this.debrisHead = 0;

    // ---- parties de robots qui volent (meshes réels)
    this.flying = [];

    // ---- explosions (sphères additives)
    this.explosions = [];
    const eg = new THREE.IcosahedronGeometry(1, 2);
    for (let i = 0; i < 8; i++) {
      const m = new THREE.Mesh(eg, new THREE.MeshBasicMaterial({ color: 0xffa030, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
      m.visible = false; m.renderOrder = 6; scene.add(m);
      const core = new THREE.Mesh(eg, new THREE.MeshBasicMaterial({ color: 0xfff0c0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
      core.visible = false; core.renderOrder = 7; scene.add(core);
      this.explosions.push({ m, core, t: 1, dur: 0.6, size: 3 });
    }

    // ---- traçantes / tirs ennemis
    this.tracers = [];
    const tg = new THREE.BoxGeometry(1, 1, 1); tg.translate(0, 0, -0.5);
    for (let i = 0; i < 12; i++) {
      const m = new THREE.Mesh(tg, new THREE.MeshBasicMaterial({ color: 0xff5040, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
      m.visible = false; m.renderOrder = 6; scene.add(m);
      this.tracers.push({ m, t: 1, dur: 0.15 });
    }

    // ---- éclairs de bouche (sprites)
    this.flashes = [];
    for (let i = 0; i < 10; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: textures.flash(), color: 0xffd080, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
      s.visible = false; s.renderOrder = 8; scene.add(s);
      this.flashes.push({ s, t: 1, dur: 0.08 });
    }

    // ---- impacts de balles (décalcomanies)
    this.holes = [];
    const hg = new THREE.PlaneGeometry(0.18, 0.18);
    const hm = new THREE.MeshBasicMaterial({ map: textures.hole(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
    for (let i = 0; i < 40; i++) { const m = new THREE.Mesh(hg, hm); m.visible = false; scene.add(m); this.holes.push(m); }
    this.holeHead = 0;

    // ---- fumée (sprites gris)
    this.smokes = [];
    for (let i = 0; i < 24; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: textures.glow(), color: 0x333340, transparent: true, depthWrite: false, opacity: 0.6 }));
      s.visible = false; scene.add(s); this.smokes.push({ s, t: 1, dur: 1.5, v: new THREE.Vector3(), size: 1 });
    }
    this.smokeHead = 0;
  }

  spark(p, v, color, life = 0.4, grav = 9) {
    const s = this.sparks[this.sparkHead]; this.sparkHead = (this.sparkHead + 1) % this.maxSparks;
    s.p.copy(p); s.v.copy(v); s.life = s.max = life; s.grav = grav;
    _c.set(color); s.r = _c.r; s.g = _c.g; s.b = _c.b;
  }

  /** Gerbe d'étincelles (impact sur métal) */
  burst(p, normal, n = 10, color = 0xffd060, speed = 6, spread = 1) {
    for (let i = 0; i < n; i++) {
      _v.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(spread);
      if (normal) _v.add(normal).normalize(); else _v.normalize();
      _v.multiplyScalar(speed * rand(0.4, 1.1));
      this.spark(p, _v, i % 3 === 0 ? 0xffffff : color, rand(0.15, 0.45));
    }
  }

  /** Pièces métalliques qui volent */
  pieces(p, n = 6, colors = [0x8a94a6, 0xffc030, 0x444a55], size = 0.12, speed = 5, floor = 0) {
    for (let i = 0; i < n; i++) {
      const d = this.debris[this.debrisHead]; this.debrisHead = (this.debrisHead + 1) % this.maxDebris;
      d.p.copy(p); d.v.set(rand(-1, 1) * speed, rand(0.4, 1.3) * speed, rand(-1, 1) * speed);
      d.r.set(rand(0, 6), rand(0, 6), rand(0, 6)); d.w.set(rand(-12, 12), rand(-12, 12), rand(-12, 12));
      const s = size * rand(0.5, 1.4); d.s.set(s * rand(0.6, 1.6), s * rand(0.3, 1), s * rand(0.6, 1.4));
      d.life = rand(1.2, 2.2); d.floor = floor; d.color.set(colors[i % colors.length]);
    }
  }

  /** Fait voler les parties d'un robot détruit */
  scatter(meshes, origin, force = 5, floor = 0) {
    for (const m of meshes) {
      this.scene.attach(m);
      _v.copy(m.position).sub(origin); _v.y = Math.abs(_v.y) + 0.5; _v.normalize();
      this.flying.push({
        m, v: _v.clone().multiplyScalar(force * rand(0.5, 1.2)).add(new THREE.Vector3(rand(-1, 1), rand(1, 3), rand(-1, 1))),
        w: new THREE.Vector3(rand(-8, 8), rand(-8, 8), rand(-8, 8)), life: rand(1.0, 1.6), floor,
      });
    }
  }

  explosion(p, size = 3, color = 0xffa030) {
    const e = this.explosions.find((x) => x.t >= x.dur) || this.explosions[0];
    e.t = 0; e.dur = 0.55 + size * 0.04; e.size = size;
    e.m.position.copy(p); e.core.position.copy(p);
    e.m.material.color.set(color); e.m.visible = e.core.visible = true;
    this.burst(p, null, 24, 0xffb040, 9 + size, 1);
    this.pieces(p, 8, [0x30323a, 0xff8030, 0x8a94a6], 0.18, 6, p.y - 2);
    for (let i = 0; i < 4; i++) this.smoke(_v.copy(p).add(new THREE.Vector3(rand(-1, 1), rand(0, 1), rand(-1, 1))), size * 0.6);
  }

  smoke(p, size = 1.5) {
    const s = this.smokes[this.smokeHead]; this.smokeHead = (this.smokeHead + 1) % this.smokes.length;
    s.s.position.copy(p); s.t = 0; s.dur = rand(1, 1.8); s.size = size; s.v.set(rand(-0.3, 0.3), rand(0.8, 1.6), rand(-0.3, 0.3)); s.s.visible = true;
  }

  tracer(from, to, color = 0xff4030, width = 0.06, dur = 0.12) {
    const t = this.tracers.find((x) => x.t >= x.dur) || this.tracers[0];
    t.t = 0; t.dur = dur; t.m.visible = true;
    t.m.position.copy(from); t.m.lookAt(to);
    const len = from.distanceTo(to); t.m.scale.set(width, width, len);
    t.m.material.color.set(color); t.m.material.opacity = 1;
  }

  muzzle(p, size = 0.6, color = 0xffd080) {
    const f = this.flashes.find((x) => x.t >= x.dur) || this.flashes[0];
    f.t = 0; f.dur = 0.07; f.s.visible = true; f.s.position.copy(p); f.s.scale.set(size, size, 1);
    f.s.material.color.set(color); f.s.material.rotation = Math.random() * 6;
  }

  hole(p, normal) {
    const m = this.holes[this.holeHead]; this.holeHead = (this.holeHead + 1) % this.holes.length;
    m.position.copy(p).addScaledVector(normal, 0.01);
    _q.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal); m.quaternion.copy(_q);
    m.rotateZ(Math.random() * 6); m.visible = true;
  }

  clear() {
    for (const s of this.sparks) s.life = 0;
    for (const d of this.debris) d.life = 0;
    for (const f of this.flying) f.m.removeFromParent();
    this.flying.length = 0;
    for (const h of this.holes) h.visible = false;
    for (const e of this.explosions) { e.t = e.dur; e.m.visible = e.core.visible = false; }
    for (const s of this.smokes) { s.t = s.dur; s.s.visible = false; }
  }

  update(dt) {
    // étincelles
    let n = 0;
    for (const s of this.sparks) {
      if (s.life <= 0) continue;
      s.life -= dt; if (s.life <= 0) continue;
      s.v.y -= s.grav * dt; s.p.addScaledVector(s.v, dt);
      const k = s.life / s.max;
      this.sPos[n * 3] = s.p.x; this.sPos[n * 3 + 1] = s.p.y; this.sPos[n * 3 + 2] = s.p.z;
      this.sCol[n * 3] = s.r * k; this.sCol[n * 3 + 1] = s.g * k; this.sCol[n * 3 + 2] = s.b * k;
      n++;
    }
    const sg = this.sparkPts.geometry; sg.setDrawRange(0, n);
    if (n) { sg.attributes.position.needsUpdate = true; sg.attributes.color.needsUpdate = true; }
    this.sparkPts.visible = n > 0;

    // débris
    let dn = 0;
    for (const d of this.debris) {
      if (d.life <= 0) continue;
      d.life -= dt; if (d.life <= 0) continue;
      d.v.y -= 14 * dt; d.p.addScaledVector(d.v, dt);
      if (d.p.y < d.floor + d.s.y / 2) { d.p.y = d.floor + d.s.y / 2; d.v.y *= -0.35; d.v.x *= 0.6; d.v.z *= 0.6; d.w.multiplyScalar(0.6); }
      d.r.x += d.w.x * dt; d.r.y += d.w.y * dt; d.r.z += d.w.z * dt;
      const sc = Math.min(1, d.life * 2);
      _q.setFromEuler(d.r); _s.copy(d.s).multiplyScalar(sc);
      _m.compose(d.p, _q, _s);
      this.debrisMesh.setMatrixAt(dn, _m); this.debrisMesh.setColorAt(dn, d.color);
      dn++;
    }
    this.debrisMesh.count = dn;
    if (dn) { this.debrisMesh.instanceMatrix.needsUpdate = true; this.debrisMesh.instanceColor.needsUpdate = true; }

    // parties de robot
    for (let i = this.flying.length - 1; i >= 0; i--) {
      const f = this.flying[i];
      f.life -= dt;
      f.v.y -= 14 * dt; f.m.position.addScaledVector(f.v, dt);
      if (f.m.position.y < f.floor + 0.1) { f.m.position.y = f.floor + 0.1; f.v.y *= -0.3; f.v.x *= 0.5; f.v.z *= 0.5; f.w.multiplyScalar(0.5); }
      f.m.rotation.x += f.w.x * dt; f.m.rotation.y += f.w.y * dt; f.m.rotation.z += f.w.z * dt;
      if (f.life < 0.3) f.m.scale.multiplyScalar(Math.max(0, 1 - dt * 6));
      if (f.life <= 0) { f.m.removeFromParent(); this.flying.splice(i, 1); }
    }

    // explosions
    for (const e of this.explosions) {
      if (e.t >= e.dur) continue;
      e.t += dt; const k = Math.min(1, e.t / e.dur);
      const s = e.size * (0.3 + Math.sqrt(k) * 0.9);
      e.m.scale.setScalar(s); e.core.scale.setScalar(s * 0.6 * (1 - k));
      e.m.material.opacity = (1 - k) * 0.9; e.core.material.opacity = 1 - k;
      if (k >= 1) e.m.visible = e.core.visible = false;
    }
    for (const t of this.tracers) {
      if (t.t >= t.dur) continue;
      t.t += dt; t.m.material.opacity = 1 - t.t / t.dur; if (t.t >= t.dur) t.m.visible = false;
    }
    for (const f of this.flashes) {
      if (f.t >= f.dur) continue;
      f.t += dt; if (f.t >= f.dur) f.s.visible = false;
    }
    for (const s of this.smokes) {
      if (s.t >= s.dur) continue;
      s.t += dt; const k = s.t / s.dur;
      s.s.position.addScaledVector(s.v, dt);
      s.s.scale.setScalar(s.size * (0.6 + k * 1.6)); s.s.material.opacity = 0.55 * (1 - k);
      if (k >= 1) s.s.visible = false;
    }
  }
}
