// Boss final : TITAN-90 — robot volant avec plusieurs points faibles
import * as THREE from 'three';
import { clamp, lerp, rand, v3 } from './util.js';
import { Missile } from './entities.js';

const G = {
  box: new THREE.BoxGeometry(1, 1, 1),
  sphere: new THREE.SphereGeometry(1, 16, 12),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 14),
  ring: new THREE.RingGeometry(0.86, 1, 48),
};

export class Boss {
  constructor(game, def) {
    this.game = game; this.def = def; this.isBoss = true; this.isEnemy = true; this.kind = 'boss';
    this.alive = true; this.removed = false;
    this.name = def.name || 'TITAN-90';
    this.base = v3(def.pos); this.range = def.range ?? 6;
    this.mats = {
      armor: new THREE.MeshLambertMaterial({ color: 0x5f6a80 }),
      dark: new THREE.MeshLambertMaterial({ color: 0x22252e }),
      accent: new THREE.MeshLambertMaterial({ color: 0xffb000 }),
      visor: new THREE.MeshBasicMaterial({ color: 0xff1a30 }),
      weak: new THREE.MeshBasicMaterial({ color: 0xff7a00 }),
      core: new THREE.MeshBasicMaterial({ color: 0x40e8ff }),
      dead: new THREE.MeshLambertMaterial({ color: 0x15161a }),
      flash: new THREE.MeshBasicMaterial({ color: 0xffffff }),
      flame: new THREE.MeshBasicMaterial({ color: 0x40c0ff, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false }),
    };
    // palette personnalisable par niveau
    const pal = def.palette || {};
    for (const [k, v] of Object.entries(pal)) if (this.mats[k]) this.mats[k].color.set(v);
    const g = new THREE.Group(); this.group = g;
    const body = new THREE.Group(); g.add(body); this.body = body;
    this.meshes = [];
    const add = (parent, geo, mat, sx, sy, sz, x, y, z, part = 'armor') => {
      const m = new THREE.Mesh(geo, mat); m.scale.set(sx, sy, sz); m.position.set(x, y, z);
      m.userData.part = part; m.userData.baseMat = mat; m.userData.ent = this;
      parent.add(m); this.meshes.push(m); return m;
    };
    const M = this.mats;
    // torse
    add(body, G.box, M.armor, 3.0, 2.2, 1.8, 0, 0, 0);
    add(body, G.box, M.dark, 3.2, 0.3, 1.9, 0, 1.05, 0);
    add(body, G.box, M.accent, 0.3, 1.6, 0.1, -1.2, 0, 0.92); add(body, G.box, M.accent, 0.3, 1.6, 0.1, 1.2, 0, 0.92);
    // noyau + volets
    const core = add(body, G.sphere, M.core, 0.5, 0.5, 0.35, 0, 0.05, 0.85, 'core');
    this.shutters = [add(body, G.box, M.dark, 0.75, 1.3, 0.22, -0.38, 0.05, 1.02), add(body, G.box, M.dark, 0.75, 1.3, 0.22, 0.38, 0.05, 1.02)];
    // tête
    const head = new THREE.Group(); head.position.set(0, 1.55, 0.2); body.add(head); this.head = head;
    add(head, G.box, M.armor, 1.1, 0.8, 1.0, 0, 0, 0);
    add(head, G.box, M.visor, 0.9, 0.16, 0.05, 0, 0.05, 0.51);
    add(head, G.box, M.dark, 0.08, 0.8, 0.08, -0.45, 0.6, 0); add(head, G.box, M.dark, 0.08, 0.8, 0.08, 0.45, 0.6, 0);
    // épaules, bras-canons
    this.cannonMuzzles = {};
    for (const s of [-1, 1]) {
      add(body, G.box, M.armor, 1.1, 0.95, 1.25, s * 2.05, 0.75, 0);
      add(body, G.box, M.accent, 1.12, 0.12, 1.27, s * 2.05, 0.4, 0);
      add(body, G.box, M.dark, 0.5, 1.0, 0.5, s * 2.15, -0.2, 0);
      const id = s < 0 ? 'canonG' : 'canonD';
      const arm = new THREE.Group(); arm.position.set(s * 2.25, -0.9, 0.5); body.add(arm);
      add(arm, G.box, M.dark, 0.95, 0.95, 2.0, 0, 0, 0, id);
      const glowMat = M.weak.clone();
      const w1 = add(arm, G.box, glowMat, 1.0, 0.18, 1.6, 0, 0.3, -0.1, id);
      const w2 = add(arm, G.cyl, glowMat, 0.36, 0.3, 0.36, 0, 0, 1.08, id); w2.rotation.x = Math.PI / 2;
      add(arm, G.cyl, M.dark, 0.22, 0.32, 0.22, 0, 0, 1.25, id).rotation.x = Math.PI / 2;
      const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0, 1.5); arm.add(muzzle);
      this.cannonMuzzles[id] = muzzle;
      this[id + 'Arm'] = arm; this[id + 'Glow'] = glowMat; void w1;
    }
    // lance-missiles
    const pod = new THREE.Group(); pod.position.set(2.05, 1.75, 0); body.add(pod); this.pod = pod;
    const podMat = M.weak.clone(); this.podGlow = podMat;
    add(pod, G.box, M.dark, 1.3, 0.9, 1.2, 0, 0, 0, 'missiles');
    add(pod, G.box, podMat, 1.32, 0.12, 1.22, 0, 0.38, 0, 'missiles');
    for (let i = 0; i < 6; i++) add(pod, G.cyl, M.visor, 0.13, 0.08, 0.13, -0.38 + (i % 3) * 0.38, i < 3 ? 0.12 : -0.2, 0.61, 'missiles').rotation.x = Math.PI / 2;
    // bas du corps + réacteurs
    add(body, G.box, M.dark, 2.0, 0.8, 1.4, 0, -1.5, 0);
    this.flames = [];
    for (const s of [-1, 1]) {
      add(body, G.cyl, M.armor, 0.45, 0.8, 0.45, s * 0.8, -2.2, 0);
      const f = new THREE.Mesh(new THREE.ConeGeometry(0.4, 1.8, 10), M.flame);
      f.rotation.x = Math.PI; f.position.set(s * 0.8, -3.4, 0); body.add(f); this.flames.push(f);
    }
    g.scale.setScalar(def.scale || 1.35);

    this.weak = {
      canonG: { label: 'CANON G', hp: def.cannonHp || 12, max: def.cannonHp || 12, alive: true, glow: this.canonGGlow },
      canonD: { label: 'CANON D', hp: def.cannonHp || 12, max: def.cannonHp || 12, alive: true, glow: this.canonDGlow },
      missiles: { label: 'MISSILES', hp: def.podHp || 10, max: def.podHp || 10, alive: true, glow: this.podGlow },
      core: { label: 'NOYAU', hp: def.coreHp || 24, max: def.coreHp || 24, alive: true, glow: M.core, armored: true },
    };
    this.coreMesh = core;

    this.ringMat = new THREE.MeshBasicMaterial({ color: 0xffe030, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide });
    this.ring = new THREE.Mesh(G.ring, this.ringMat); this.ring.renderOrder = 30; this.ring.visible = false;
    game.scene.add(this.ring);

    g.position.copy(this.base); g.position.y -= 14;
    game.scene.add(g);
    this.state = 'arrive'; this.t = 0; this.phase = 1;
    this.attack = null; this.attackGap = 1.5;
    this.missileT = 4; this.droneT = 3; this.flashT = 0;
    this.shutterOpen = 0; this.dyingT = 0; this.smokeT = 0;
    this._p = new THREE.Vector3();
  }

  get chestPos() { return this.group.position; }
  get aimPoint() {
    // l'aide à la visée cible le point faible actif le plus pertinent
    const id = this.weak.canonG.alive ? 'canonG' : this.weak.canonD.alive ? 'canonD' : this.weak.missiles.alive ? 'missiles' : 'core';
    return this.weakPos(id, this._p);
  }
  get isActive() { return this.state === 'fight'; }
  hitTargets() { return this.meshes; }

  weakPos(id, out) {
    if (id === 'core') this.coreMesh.getWorldPosition(out);
    else if (id === 'missiles') this.pod.getWorldPosition(out);
    else this[id + 'Arm'].getWorldPosition(out);
    return out;
  }

  get hpRatio() {
    let hp = 0, max = 0; for (const w of Object.values(this.weak)) { hp += Math.max(0, w.hp); max += w.max; }
    return hp / max;
  }

  update(dt) {
    if (this.removed) return;
    this.t += dt;
    const g = this.group, cam = this.game.camera.position;
    if (this.flashT > 0) { this.flashT -= dt; if (this.flashT <= 0) for (const m of this.meshes) if (m.material === this.mats.flash) m.material = m.userData.curMat || m.userData.baseMat; }
    // flammes des réacteurs
    for (const f of this.flames) { f.scale.set(1, 0.8 + Math.random() * 0.4, 1); }
    // pulsation des points faibles
    const pulse = 0.6 + Math.sin(this.t * 8) * 0.4;
    for (const [id, w] of Object.entries(this.weak)) {
      if (!w.alive || id === 'core') continue;
      w.glow.color.setRGB(1, 0.35 + pulse * 0.3, 0.05 * pulse);
    }
    if (this.phase === 2) this.mats.core.color.setRGB(0.3 + pulse * 0.7, 0.9, 1);

    if (this.state === 'arrive') {
      const k = clamp(this.t / 3.2, 0, 1);
      g.position.set(this.base.x, lerp(this.base.y - 14, this.base.y, 1 - Math.pow(1 - k, 3)), this.base.z);
      this.face(cam, 1);
      if (k >= 1) { this.state = 'fight'; this.t = 0; this.game.onBossReady(this); }
      return;
    }
    if (this.state === 'dying') { this.updateDying(dt); return; }

    // déplacement
    const speed = this.phase === 2 ? 0.75 : 0.45;
    g.position.x = this.base.x + Math.sin(this.t * speed) * this.range;
    g.position.y = this.base.y + Math.sin(this.t * 1.3) * 0.5;
    g.position.z = this.base.z + Math.sin(this.t * speed * 0.5) * 1.5;
    this.face(cam, Math.min(1, dt * 3));
    this.body.rotation.z = -Math.cos(this.t * speed) * 0.08;

    // volets du noyau
    if (this.phase === 2 && this.shutterOpen < 1) {
      this.shutterOpen = Math.min(1, this.shutterOpen + dt * 1.2);
      this.shutters[0].position.x = -0.38 - this.shutterOpen * 0.8; this.shutters[1].position.x = 0.38 + this.shutterOpen * 0.8;
    }
    // fumée des points détruits
    this.smokeT -= dt;
    if (this.smokeT <= 0) {
      this.smokeT = 0.25;
      for (const [id, w] of Object.entries(this.weak)) if (!w.alive && id !== 'core') this.game.effects.smoke(this.weakPos(id, this._p), 1.2);
    }

    this.updateAttacks(dt);
  }

  face(cam, k) {
    const p = this.group.position;
    const yaw = Math.atan2(cam.x - p.x, cam.z - p.z);
    let d = yaw - this.group.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d));
    this.group.rotation.y += d * k;
  }

  updateAttacks(dt) {
    const game = this.game;
    // attaque télégraphiée en cours (cercle qui se resserre)
    if (this.attack) {
      const a = this.attack; a.t += dt;
      const k = clamp(a.t / a.dur, 0, 1);
      const pos = this.attackPos(a, this._p);
      this.ring.visible = true; this.ring.position.copy(pos); this.ring.quaternion.copy(game.camera.quaternion);
      this.ring.scale.setScalar(lerp(a.big ? 5 : 3.2, a.big ? 1.2 : 0.8, k));
      this.ringMat.color.setRGB(1, k < 0.5 ? 0.9 : k < 0.8 ? 0.5 : 0.1, k < 0.5 ? 0.15 : 0.05);
      this.ringMat.opacity = k > 0.8 ? (Math.sin(a.t * 40) > 0 ? 1 : 0.3) : 0.9;
      if (k > 0.75 && !a.warned) { a.warned = true; game.audio.play('warn'); }
      if (a.id !== 'core' && !this.weak[a.id].alive) { this.attack = null; this.ring.visible = false; this.attackGap = 1.0; }
      else if (k >= 1) {
        const from = pos.clone();
        if (a.id === 'core') {
          game.effects.tracer(from, game.camera.position.clone().add(new THREE.Vector3(0, -0.4, 0)), 0xff2040, 0.5, 0.5);
          game.audio.play('laser');
        } else game.effects.muzzle(from, 2.2, 0xff9040);
        game.enemyFire(this, from, a.id === 'core');
        this.attack = null; this.ring.visible = false;
        this.attackGap = this.phase === 2 ? rand(1.2, 1.8) : rand(0.9, 1.6);
      }
    } else {
      this.attackGap -= dt;
      if (this.attackGap <= 0) {
        if (this.phase === 1) {
          const cannons = ['canonG', 'canonD'].filter((id) => this.weak[id].alive);
          if (cannons.length) {
            this.lastCannon = cannons.length === 2 ? (this.lastCannon === 'canonG' ? 'canonD' : 'canonG') : cannons[0];
            this.attack = { id: this.lastCannon, t: 0, dur: this.def.cannonDelay || 2.4 };
          } else this.attackGap = 1;
        } else {
          this.attack = { id: 'core', t: 0, dur: this.def.laserDelay || 3.4, big: true };
          game.audio.play('charge');
        }
      }
    }
    // missiles
    if (this.weak.missiles.alive) {
      this.missileT -= dt;
      if (this.missileT <= 0) {
        this.missileT = this.def.missileEvery || 7.5;
        const n = this.phase === 2 ? 2 : 3;
        for (let i = 0; i < n; i++) {
          setTimeout(() => {
            if (this.state !== 'fight' || !this.weak.missiles.alive || this.game.paused) return;
            const from = this.weakPos('missiles', new THREE.Vector3()); from.y += 0.6;
            const target = game.camera.position.clone().add(new THREE.Vector3(rand(-0.6, 0.6), -0.5, 0));
            game.addEntity(new Missile(game, from, target, 3.4 + i * 0.15));
            game.audio.play('missile');
          }, i * 380);
        }
      }
    }
    // phase 2 : drones de soutien
    if (this.phase === 2) {
      this.droneT -= dt;
      if (this.droneT <= 0) {
        this.droneT = this.def.droneEvery || 9;
        const drones = game.entities.filter((e) => e.alive && e.kind === 'drone').length;
        for (let i = 0; i < Math.min(2, 3 - drones); i++) {
          const p = this.group.position;
          game.spawn({ type: 'drone', entry: 'fly', from: [p.x, p.y + 2, p.z], pos: [p.x + rand(-9, 9), p.y + rand(-3, 1), p.z + rand(6, 10)], delay: 3.2, dur: 1.4 });
        }
      }
    }
  }

  attackPos(a, out) {
    if (a.id === 'core') return this.coreMesh.getWorldPosition(out);
    return this.cannonMuzzles[a.id].getWorldPosition(out);
  }

  flash(meshes) {
    this.flashT = 0.06;
    for (const m of meshes) { if (m.material !== this.mats.flash) m.userData.curMat = m.material; m.material = this.mats.flash; }
  }

  hit(part, dmg, point) {
    if (this.state !== 'fight') return { armor: true };
    const w = this.weak[part];
    if (!w || !w.alive || (part === 'core' && this.phase < 2)) return { armor: true };
    w.hp -= dmg;
    this.flash(this.meshes.filter((m) => m.userData.part === part));
    if (w.hp <= 0) {
      w.alive = false; w.hp = 0;
      this.destroyPart(part);
      if (part === 'core') { this.startDying(); return { killed: true, weak: true, points: 5000, kind: 'boss', bossKill: true }; }
      return { partDestroyed: w.label, weak: true, points: 1000 };
    }
    return { weak: true, points: 20, bossPart: true };
  }

  destroyPart(id) {
    const p = this.weakPos(id, new THREE.Vector3());
    this.game.effects.explosion(p, 3.2);
    this.game.audio.play('explosion');
    this.game.shake(0.5);
    for (const m of this.meshes) if (m.userData.part === id) { m.material = this.mats.dead; m.userData.curMat = this.mats.dead; m.userData.part = 'armor'; }
    if (this.attack && this.attack.id === id) { this.attack = null; this.ring.visible = false; this.attackGap = 1; }
    if (id !== 'core' && !this.weak.canonG.alive && !this.weak.canonD.alive && !this.weak.missiles.alive) {
      this.phase = 2; this.weak.core.armored = false; this.attack = null; this.ring.visible = false; this.attackGap = 2.2;
      this.game.onBossPhase2(this);
    }
    if (id === 'missiles') this.game.entities.forEach((e) => { if (e.isMissile && e.alive) e.hit(); });
  }

  startDying() {
    this.state = 'dying'; this.dyingT = 0; this.ring.visible = false; this.attack = null; this.boomT = 0;
    this.game.onBossDying(this);
  }

  updateDying(dt) {
    this.dyingT += dt; this.boomT -= dt;
    const g = this.group;
    g.position.x += Math.sin(this.dyingT * 50) * 0.05;
    g.position.y -= dt * this.dyingT * 0.8;
    this.body.rotation.z += dt * 0.25; this.body.rotation.x += dt * 0.1;
    if (this.boomT <= 0) {
      this.boomT = 0.18;
      const m = this.meshes[Math.floor(Math.random() * this.meshes.length)];
      const p = m.getWorldPosition(new THREE.Vector3());
      this.game.effects.explosion(p, rand(1.5, 3));
      this.game.audio.play('explosion');
      this.game.shake(0.25);
    }
    if (this.dyingT > 3) {
      const c = g.position.clone();
      this.game.effects.explosion(c, 9, 0xffc060);
      this.game.effects.explosion(c.clone().add(new THREE.Vector3(2, 1, 0)), 6);
      this.game.effects.explosion(c.clone().add(new THREE.Vector3(-2, -1, 1)), 6);
      this.game.audio.play('bigExplosion');
      this.game.shake(1.2);
      this.game.effects.scatter(this.meshes.filter((m, i) => i % 2 === 0), c, 14, this.base.y - 12);
      this.alive = false; this.remove();
      this.game.onBossDefeated(this);
    }
  }

  remove() {
    if (this.removed) return; this.removed = true; this.alive = false;
    this.group.removeFromParent(); this.ring.removeFromParent();
  }
}
