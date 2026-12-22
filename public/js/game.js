// Cœur du jeu : caméra sur rail, zones de combat, tir, score
import * as THREE from 'three';
import { World } from './world.js';
import { Effects } from './effects.js';
import { Viewmodel } from './weapon.js';
import { Enemy, Hostage, Item, Grenade, Rocket, createPrewarmSet } from './entities.js';
import { WEAPONS } from './weapons.js';
import { Boss } from './boss.js';
import { clamp, lerp, damp, rand, smoothstep, lerpAngle, wrapAngle, yawPitchTo, v3, DEG } from './util.js';

const START_LIVES = 5;
const MAX_LIVES = 9;
const FOV_HIP = 64;
const SWITCH_TIME = 0.4; // changement d'arme (s)

const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _fwd = new THREE.Vector3(), _ray = new THREE.Ray();
const _rc = new THREE.Raycaster();

export class Game {
  constructor(app, level) {
    this.app = app; this.level = level;
    this.audio = app.audio; this.hud = app.hud; this.input = app.input; this.settings = app.settings;
    const scene = this.scene = new THREE.Scene();
    const f = level.fog; scene.fog = new THREE.Fog(f.color, f.near, f.far);
    scene.background = new THREE.Color(f.color);
    const L = level.light;
    scene.add(new THREE.HemisphereLight(L.sky, L.ground, L.hemi));
    const sun = new THREE.DirectionalLight(L.sun, L.sunI); sun.position.set(...L.sunDir); scene.add(sun);
    this.camera = new THREE.PerspectiveCamera(FOV_HIP, 1, 0.05, 900);
    this.camera.rotation.order = 'YXZ';
    scene.add(this.camera);
    this.world = new World(scene); this.world.build(level.scenery); this.world.camera = this.camera;
    this.effects = new Effects(scene);
    this.viewmodel = new Viewmodel();
    this.entities = []; this.targets = []; this.rockets = [];
    this.grenadesInAir = [];
    this.time = 0; this.paused = false;
    this.state = 'attract';
    this.debug = { god: false };
    this.attractT = 0;
  }

  /** Compile les shaders à l'avance pour éviter les saccades au premier ennemi */
  prewarm(renderer) {
    const set = createPrewarmSet(this);
    set.forEach((g, i) => { g.position.set(i * 2 - 3, 0, -6); this.camera.add(g); });
    this.camera.position.set(0, 1.6, 0); this.camera.updateMatrixWorld(true);
    this.effects.explosion(new THREE.Vector3(0, 1.6, -5), 1);
    this.effects.tracer(new THREE.Vector3(0, 1, -5), new THREE.Vector3(0, 1.6, 0));
    try { renderer.compile(this.scene, this.camera); renderer.compile(this.viewmodel.scene, this.viewmodel.camera); } catch (e) { /* ignore */ }
    set.forEach((g) => this.camera.remove(g));
    this.effects.clear();
  }

  setAspect(a) { this.camera.aspect = a; this.camera.updateProjectionMatrix(); this.viewmodel.setAspect(a); }

  // =================================================================== démarrage / état
  start() {
    this.clearEntities();
    for (const d of Object.values(this.world.doors)) d.reset();
    this.effects.clear();
    this.p = {
      lives: START_LIVES, ammo: WEAPONS[0].mag, weapon: 0, ammoBy: WEAPONS.map((w) => w.mag), switchT: 0, grenades: 3, reloadT: -1, cover: 0, fireCd: 0, invuln: 0, emptyLatch: false,
      score: 0, combo: 0, maxCombo: 0, shots: 0, hits: 0, kills: 0, weak: 0, hostSaved: 0, hostHit: 0, continues: 0, time: 0,
      ads: 0, throwCd: 0,
    };
    const s = this.level.start;
    this.basePos = v3(s.pos);
    const yp = yawPitchTo(this.basePos, v3(s.look));
    this.baseYaw = yp.yaw; this.basePitch = yp.pitch;
    this.aimYaw = 0; this.aimPitch = 0; this.recoil = 0; this.shakeAmp = 0; this.sway = { x: 0, y: 0 };
    this.cone = [25 * DEG, 18 * DEG];
    this.zoneIdx = -1; this.zone = null; this.state = 'intro'; this.stateT = 0;
    this.fov = FOV_HIP; this.camera.fov = FOV_HIP; this.camera.updateProjectionMatrix();
    this.boss = null; this.bossShown = false; this.armorMsgT = 0;
    this.input.resetAds();
    this.viewmodel.setWeapon(WEAPONS[0].id, true);
    this.hud.banner(this.level.subtitle, this.level.name, 2.4);
    this.audio.playMusic('stage');
    this.time = 0;
    this.applyCamera(0);
  }

  clearEntities() {
    for (const e of this.entities) e.remove();
    for (const g of this.grenadesInAir) g.remove();
    for (const r of this.rockets || []) r.remove();
    this.entities.length = 0; this.grenadesInAir.length = 0; this.rockets = [];
  }

  addEntity(e) { this.entities.push(e); return e; }

  spawn(def) {
    if (def.door) this.openDoor(def.door);
    if (def.type === 'hostage') return this.addEntity(new Hostage(this, def));
    return this.addEntity(new Enemy(this, def, this.level.difficulty || 1));
  }

  openDoor(id) {
    const d = this.world.doors[id];
    if (d && d.target !== 1) { d.openNow(); this.audio.play('door'); }
  }

  // =================================================================== parcours
  startMove(i) {
    const z = this.level.zones[i];
    this.zoneIdx = i; this.zone = z;
    const pts = [this.basePos.clone(), ...(z.via || []).map(v3), v3(z.pos)];
    this.curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    this.moveDur = z.moveTime || 4; this.moveT = 0;
    this.moveStart = { yaw: this.baseYaw, pitch: this.basePitch };
    const end = yawPitchTo(v3(z.pos), v3(z.look));
    this.moveEnd = end;
    this.travelYaw = this.baseYaw;
    this.state = 'move'; this.stateT = 0;
    this.cone = [25 * DEG, 18 * DEG];
    for (const id of z.open || []) this.openDoor(id);
  }

  updateMove(dt) {
    this.moveT += dt;
    const k = clamp(this.moveT / this.moveDur, 0, 1);
    const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; // ease in-out cubique
    const ee = lerp(k, e, 0.65);
    this.curve.getPointAt(ee, this.basePos);
    // direction de déplacement (lissée)
    this.curve.getTangentAt(Math.min(1, ee + 0.03), _v);
    const horiz = Math.hypot(_v.x, _v.z);
    if (horiz > 0.35) this.travelYaw = lerpAngle(this.travelYaw, Math.atan2(-_v.x, -_v.z), 1 - Math.exp(-5 * dt));
    const travelPitch = this.zone.lookAhead === 'level' ? 0.12 : clamp(Math.atan2(_v.y, horiz) * 0.5, -0.25, 0.25);
    const w0 = smoothstep(0, 0.3, k), w1 = smoothstep(0.55, 1, k);
    let yaw = lerpAngle(this.moveStart.yaw, this.travelYaw, w0); yaw = lerpAngle(yaw, this.moveEnd.yaw, w1);
    let pitch = lerp(this.moveStart.pitch, travelPitch, w0); pitch = lerp(pitch, this.moveEnd.pitch, w1);
    this.baseYaw = yaw; this.basePitch = pitch;
    // balancement de marche
    const bob = Math.sin(this.moveT * 9) * 0.035 * (1 - w1) * w0;
    this.basePos.y += bob;
    // la visée revient doucement au centre
    this.aimYaw = damp(this.aimYaw, 0, 2.5, dt); this.aimPitch = damp(this.aimPitch, 0, 2.5, dt);
    if (k >= 1) { this.curve.getPointAt(1, this.basePos); this.baseYaw = this.moveEnd.yaw; this.basePitch = this.moveEnd.pitch; this.arrive(); }
  }

  arrive() {
    const z = this.zone;
    this.state = 'combat'; this.stateT = 0; this.zoneT = 0;
    this.zoneFloor = z.floor || 0;
    this.cone = [(z.cone ? z.cone[0] : 40) * DEG, (z.cone ? z.cone[1] : 25) * DEG];
    // la caméra conserve l'orientation : on convertit l'ancienne visée dans le nouveau repère
    for (const id of z.openOnArrive || []) this.openDoor(id);
    for (const it of z.items || []) this.addEntity(new Item(this, it));
    this.waveIdx = -1; this.pending = []; this.waveDelay = 0;
    if (z.boss) {
      this.boss = this.addEntity(new Boss(this, z.boss));
      this.hud.banner('ALERTE !', z.boss.name + ' EN APPROCHE', 2.6, true);
      this.audio.play('alarm'); this.audio.playMusic('boss');
      this.waves = [];
    } else {
      this.waves = z.waves || [];
      this.hud.banner('ACTION !', z.name, 1.2);
      this.audio.play('action');
      this.nextWave();
    }
  }

  nextWave() {
    this.waveIdx++;
    if (this.waveIdx >= this.waves.length) return false;
    this.pending = this.waves[this.waveIdx].spawns.map((s) => ({ ...s }));
    this.waveT = 0;
    return true;
  }

  updateCombat(dt) {
    this.zoneT += dt;
    if (this.zone.boss) return; // le boss gère son propre déroulement
    this.waveT += dt;
    for (let i = this.pending.length - 1; i >= 0; i--) {
      if ((this.pending[i].t || 0) <= this.waveT) { this.spawn(this.pending[i]); this.pending.splice(i, 1); }
    }
    if (this.pending.length === 0 && !this.entities.some((e) => e.alive && e.isEnemy)) {
      this.waveDelay += dt;
      if (this.waveDelay > 0.7) {
        this.waveDelay = 0;
        if (!this.nextWave()) this.zoneCleared();
      }
    }
  }

  zoneCleared() {
    const z = this.zone;
    const bonus = Math.max(0, Math.round((z.par - this.zoneT) * 10)) * 10;
    this.p.score += bonus;
    this.hud.banner('ZONE NETTOYÉE', bonus > 0 ? `BONUS TEMPS +${bonus}` : 'TROP LENT…', 1.8);
    this.audio.play('clear');
    this.state = 'clear'; this.stateT = 0;
  }

  updateClear(dt) {
    this.stateT += dt;
    if (this.stateT > 2.0) {
      // les objets restants disparaissent
      for (const e of this.entities) if (e.isItem) e.remove();
      this.entities = this.entities.filter((e) => !e.removed || (e.isHostage && e.state === 'run'));
      if (this.zoneIdx + 1 < this.level.zones.length) this.startMove(this.zoneIdx + 1);
    }
  }

  // =================================================================== boucle
  update(dt) {
    this.time += dt;
    const p = this.p;
    if (this.state !== 'victory' && this.state !== 'dead') p.time += dt;
    this.world.update(dt, this.time);

    switch (this.state) {
      case 'intro': this.stateT += dt; if (this.stateT > 2.4) this.startMove(0); break;
      case 'move': this.updateMove(dt); break;
      case 'combat': this.updateCombat(dt); break;
      case 'clear': this.updateClear(dt); break;
      case 'victory': this.stateT += dt; if (this.stateT > 4 && !this.victorySent) { this.victorySent = true; this.app.onLevelComplete(this.results(true)); } break;
      default: break;
    }

    this.updatePlayer(dt);
    for (const e of this.entities) e.update(dt);
    for (const g of this.grenadesInAir) g.update(dt);
    for (const r of this.rockets) r.update(dt);
    if (this.rockets.length) this.rockets = this.rockets.filter((r) => r.alive);
    if (this.entities.some((e) => e.removed)) this.entities = this.entities.filter((e) => !e.removed);
    this.grenadesInAir = this.grenadesInAir.filter((g) => g.alive);
    this.effects.update(dt);
    this.updateHud(dt);
  }

  /** Mode démo de l'écran titre : caméra en orbite lente */
  updateAttract(dt) {
    this.attractT += dt;
    this.time += dt;
    this.world.update(dt, this.time);
    this.effects.update(dt);
    const tc = this.level.titleCam;
    const a = this.attractT * 0.06 + 0.6;
    this.camera.position.set(tc.center[0] + Math.sin(a) * tc.radius, tc.height + Math.sin(this.attractT * 0.2) * 3, tc.center[2] + Math.cos(a) * tc.radius);
    this.camera.lookAt(tc.center[0], tc.center[1], tc.center[2]);
    if (this.camera.fov !== 60) { this.camera.fov = 60; this.camera.updateProjectionMatrix(); }
  }

  // =================================================================== joueur
  updatePlayer(dt) {
    const p = this.p, inp = this.input.poll(), S = this.settings;
    const canAct = this.state === 'combat' || this.state === 'move' || this.state === 'clear';
    p.invuln = Math.max(0, p.invuln - dt);
    p.throwCd = Math.max(0, p.throwCd - dt);
    p.fireCd -= dt;
    const w = this.w;

    // ---- changement d'arme
    if (p.switchT > 0) p.switchT -= dt;
    if (canAct) {
      if (inp.weaponSelect != null) this.selectWeapon(inp.weaponSelect);
      else if (inp.weaponDelta) this.selectWeapon((p.weapon + inp.weaponDelta + WEAPONS.length) % WEAPONS.length);
    }

    // ---- couvert
    const wantCover = this.input.cover && canAct;
    const wasCovered = p.cover > 0.5;
    p.cover = damp(p.cover, wantCover ? 1 : 0, 16, dt);
    const covered = p.cover > 0.5;
    if (covered && !wasCovered && p.ammo < w.mag && p.reloadT < 0) this.startReload();

    // ---- visée (ADS)
    const ads = this.input.ads && !covered && p.reloadT < 0 && canAct;
    p.ads = damp(p.ads, ads ? 1 : 0, 14, dt);
    const fov = lerp(FOV_HIP, this.w.adsFov, p.ads);
    if (Math.abs(fov - this.camera.fov) > 0.05) { this.camera.fov = fov; this.camera.updateProjectionMatrix(); }

    // ---- rotation de la caméra
    const assist = this.aimAssistFactor();
    const adsMul = lerp(1, S.get('adsSensitivity') * (this.w.adsSens ? this.w.adsSens / 0.6 : 1), p.ads);
    const tSens = 0.0042 * S.get('sensitivity') * adsMul * assist;
    const mSens = 0.0021 * S.get('mouseSensitivity') * adsMul * assist;
    const inv = S.get('invertY') ? -1 : 1;
    const dYaw = -(inp.touchDX * tSens + inp.mouseDX * mSens);
    const dPitch = -(inp.touchDY * tSens + inp.mouseDY * mSens) * inv;
    this.aimYaw += dYaw; this.aimPitch += dPitch;
    this.aimYaw = clamp(this.aimYaw, -this.cone[0], this.cone[0]);
    this.aimPitch = clamp(this.aimPitch, -this.cone[1], this.cone[1]);
    this.sway.x = damp(this.sway.x, clamp(-dYaw * 8, -1, 1), 10, dt);
    this.sway.y = damp(this.sway.y, clamp(dPitch * 8, -1, 1), 10, dt);

    // ---- rechargement
    if (p.reloadT >= 0) {
      p.reloadT += dt * (covered ? 1.25 : 1);
      if (p.reloadT >= this.w.reload) { p.reloadT = -1; p.ammo = this.w.mag; p.emptyLatch = false; this.audio.play('reloadDone'); }
    }
    if (inp.reload && canAct && p.ammo < this.w.mag && p.reloadT < 0) this.startReload();

    // ---- état du réticule (raycast sur les cibles)
    this.applyCamera(dt);
    const aimHit = canAct ? this.pickTarget(0, 0) : null;
    this.crossState = 'none';
    if (aimHit) this.crossState = aimHit.ent.isHostage ? 'hostage' : (aimHit.ent.isEnemy || aimHit.ent.isItem) ? 'enemy' : 'none';

    // ---- tir au toucher (pistolet optique)
    const taps = inp.taps || [];
    const canShoot = canAct && !covered && p.reloadT < 0 && p.switchT <= 0;
    if (taps.length && canShoot) {
      // les tapotements tirent tout de suite, mais pas plus vite que la cadence de l'arme lente
      for (const t of taps) { if (p.fireCd > this.w.interval - 0.1) continue; this.tapShoot(t.x, t.y); p.fireCd = this.w.interval; }
    }
    const hold = this.input.holdPoint;
    if (hold && canShoot && p.fireCd <= 0) {
      if (p.ammo > 0) { this.tapShoot(hold.x, hold.y); p.fireCd = this.w.interval; }
      else if (!p.emptyLatch) { p.emptyLatch = true; this.audio.play('empty'); if (S.get('autoReload')) this.startReload(); }
    }
    // ---- tir
    const autoFire = S.get('autoFire') && this.crossState === 'enemy' && aimHit && !aimHit.ent.isItem;
    const wantFire = (this.input.fire || autoFire) && canAct;
    if (!this.input.fire && !hold) p.emptyLatch = false;
    if (wantFire && !covered && p.reloadT < 0 && p.switchT <= 0 && p.fireCd <= 0) {
      if (p.ammo > 0) { this.shoot(); p.fireCd = autoFire && !this.input.fire ? Math.max(0.16, this.w.interval) : this.w.interval; }
      else if (!p.emptyLatch) {
        p.emptyLatch = true; this.audio.play('empty'); p.fireCd = 0.25;
        if (S.get('autoReload')) this.startReload();
      }
    }
    // ---- grenade
    if (inp.grenade && canAct && !covered && p.grenades > 0 && p.throwCd <= 0) this.throwGrenade();

    // ---- arme en vue subjective
    this.viewmodel.update(dt, {
      ads: p.ads > 0.5, cover: p.cover, reloadK: p.reloadT >= 0 ? p.reloadT / this.w.reload : 0,
      moving: this.state === 'move', time: this.time, sway: this.sway,
      scoped: this.w.id === 'sniper', loaded: p.ammo > 0,
    });
    this.recoil = damp(this.recoil, 0, 12, dt);
    this.shakeAmp = damp(this.shakeAmp, 0, 5, dt);
  }

  applyCamera() {
    const cam = this.camera, p = this.p;
    const sh = this.shakeAmp;
    const sx = sh > 0.001 ? (Math.random() - 0.5) * sh * 0.05 : 0, sy = sh > 0.001 ? (Math.random() - 0.5) * sh * 0.05 : 0;
    const cover = p ? p.cover : 0;
    cam.position.copy(this.basePos);
    cam.position.y -= cover * 0.8;
    cam.rotation.set(this.basePitch + this.aimPitch + this.recoil - cover * 0.1 + sy, this.baseYaw + this.aimYaw + sx, sx * 0.5, 'YXZ');
    cam.updateMatrixWorld();
  }

  aimAssistFactor() {
    if (!this.settings.get('aimAssist') || this.state !== 'combat') return 1;
    const cam = this.camera; cam.getWorldDirection(_fwd);
    let best = Infinity;
    for (const e of this.entities) {
      if (!e.alive || !e.isEnemy || e.isHostage) continue;
      if (e.state && e.state !== 'active' && e.state !== 'fight' && e.state !== 'enter') continue;
      const ap = e.aimPoint; if (!ap) continue;
      _v.copy(ap).sub(cam.position); const dist = _v.length(); _v.divideScalar(dist);
      const ang = Math.acos(clamp(_fwd.dot(_v), -1, 1));
      const rad = Math.atan((e.isBoss ? 1.6 : (e.T ? e.T.radius : 0.5)) * 1.6 / dist) + 1.2 * DEG;
      if (ang < rad) best = Math.min(best, ang / rad);
    }
    if (best === Infinity) return 1;
    const strength = this.settings.get('aimAssistStrength');
    return 1 - strength * (1 - best * 0.5);
  }

  /** Cible visée (entités), en tenant compte du décor qui masque */
  pickTarget(spreadX, spreadY, dir = null) {
    const cam = this.camera;
    if (dir) _v.copy(dir); else _v.set(spreadX, spreadY, -1).applyQuaternion(cam.quaternion).normalize();
    _ray.set(cam.position, _v);
    this.buildTargets();
    _rc.ray.copy(_ray); _rc.far = 250; _rc.near = 0;
    const hits = _rc.intersectObjects(this.targets, false);
    let hit = null;
    for (const h of hits) { const ent = h.object.userData.ent; if (ent && ent.alive) { hit = h; break; } }
    const env = this.world.raycast(_ray, hit ? hit.distance : 250);
    if (env && (!hit || env.distance < hit.distance)) return null;
    if (!hit) return null;
    return { ent: hit.object.userData.ent, part: hit.object.userData.part, point: hit.point, distance: hit.distance };
  }

  /** Direction (monde) passant par un point de l'écran (px) */
  dirFromScreen(x, y, out = new THREE.Vector3()) {
    const cam = this.camera;
    out.set((x / this.app.width) * 2 - 1, -(y / this.app.height) * 2 + 1, 0.5).unproject(cam).sub(cam.position).normalize();
    return out;
  }

  /**
   * Tir au toucher : vise exactement le point touché ; si rien n'est touché et que l'aide
   * à la visée est active, « aimante » vers le point faible / le torse de l'ennemi le plus proche du doigt.
   * Retourne { dir, hit } (hit = cible réellement touchée par ce rayon, ou null).
   */
  tapAim(x, y) {
    const dir = this.dirFromScreen(x, y);
    const exact = this.pickTarget(0, 0, dir);
    if (exact) return { dir, hit: exact };
    if (!this.settings.get('aimAssist')) return { dir, hit: null };
    const R = 34 + 40 * this.settings.get('aimAssistStrength'); // rayon d'aimantation (px)
    let best = null, bestD = R;
    const consider = (pos, ent) => {
      const sp = this.toScreen(pos); if (sp.behind) return;
      const d = Math.hypot(sp.x - x, sp.y - y);
      if (d < bestD) { bestD = d; best = sp; }
      void ent;
    };
    for (const e of this.entities) {
      if (!e.alive || e.removed || e.isHostage || e.isItem || !e.isEnemy) continue;
      if (e.isBoss) {
        if (e.state !== 'fight') continue;
        for (const id of Object.keys(e.weak)) if (e.weak[id].alive && !(id === 'core' && e.phase < 2)) consider(e.weakPos(id, new THREE.Vector3()), e);
        continue;
      }
      if (!e.isMissile && e.state !== 'active' && e.state !== 'enter') continue;
      consider(e.chestPos.clone(), e);
      const head = e.meshes && e.meshes.find((m) => m.userData.part === 'weak');
      if (head) consider(head.getWorldPosition(new THREE.Vector3()), e);
    }
    if (!best) return { dir, hit: null };
    const d2 = this.dirFromScreen(best.x, best.y);
    const h2 = this.pickTarget(0, 0, d2);
    if (h2 && !h2.ent.isHostage) return { dir: d2, hit: h2 };
    return { dir, hit: null };
  }

  /** Vrai si toucher ce point viserait un ennemi (ou un bonus) — tir immédiat dès le contact */
  tapTargetAt(x, y) {
    if (!this.p || this.state !== 'combat') return false;
    const r = this.tapAim(x, y);
    return !!(r.hit && !r.hit.ent.isHostage);
  }

  /** Tir déclenché par un toucher à l'écran */
  tapShoot(x, y) {
    const p = this.p;
    if (p.ammo <= 0) {
      this.audio.play('empty'); if (this.settings.get('autoReload')) this.startReload();
      return;
    }
    const r = this.tapAim(x, y);
    this.shoot(r.dir.clone());
    this.hud.tapMark(x, y, !!(r.hit && !r.hit.ent.isHostage));
  }

  buildTargets() {
    const t = this.targets; t.length = 0;
    for (const e of this.entities) {
      if (!e.alive || e.removed) continue;
      const list = e.hitTargets ? e.hitTargets() : e.meshes;
      for (let i = 0; i < list.length; i++) t.push(list[i]);
    }
  }

  startReload() {
    const p = this.p; if (p.reloadT >= 0 || p.ammo >= this.w.mag) return;
    p.reloadT = 0; this.audio.play('reload');
  }

  /** Arme en main */
  get w() { return WEAPONS[this.p ? this.p.weapon : 0]; }

  selectWeapon(i) {
    const p = this.p;
    if (i == null || i < 0 || i >= WEAPONS.length || i === p.weapon) return;
    p.ammoBy[p.weapon] = p.ammo;
    p.weapon = i; p.ammo = p.ammoBy[i];
    p.reloadT = -1; p.switchT = SWITCH_TIME; p.emptyLatch = false;
    this.viewmodel.setWeapon(WEAPONS[i].id);
    this.audio.play('switch');
    this.hud.weaponName(WEAPONS[i]);
  }

  /** Direction dispersée dans un cône d'angle `s` autour de `dir` */
  jitter(dir, s) {
    if (s <= 0) return dir.clone();
    const u = _v2.set(0, 1, 0).cross(dir); if (u.lengthSq() < 1e-6) u.set(1, 0, 0); u.normalize();
    const v = new THREE.Vector3().crossVectors(dir, u);
    const r = s * Math.sqrt(Math.random()), a = Math.random() * Math.PI * 2;
    return dir.clone().addScaledVector(u, r * Math.cos(a)).addScaledVector(v, r * Math.sin(a)).normalize();
  }

  /** Cibles traversées par un rayon (jusqu'à `max` entités, arrêt sur le décor et les otages) */
  pickAll(dir, max = 1) {
    const cam = this.camera;
    _ray.set(cam.position, dir);
    this.buildTargets();
    _rc.ray.copy(_ray); _rc.far = 250; _rc.near = 0;
    const out = [], seen = new Set();
    const env = this.world.raycast(_ray, 250);
    const limit = env ? env.distance : 250;
    for (const h of _rc.intersectObjects(this.targets, false)) {
      if (h.distance > limit) break;
      const ent = h.object.userData.ent;
      if (!ent || !ent.alive || seen.has(ent)) continue;
      seen.add(ent);
      out.push({ ent, part: h.object.userData.part, point: h.point, distance: h.distance });
      if (out.length >= max || ent.isHostage || ent.isBoss) break;
    }
    return { hits: out, env: out.length ? null : env };
  }

  /** Premier obstacle (cible ou décor) sur un segment — utilisé par les roquettes */
  rayHit(origin, dir, far) {
    _ray.set(origin, dir);
    this.buildTargets();
    _rc.ray.copy(_ray); _rc.far = far; _rc.near = 0;
    let best = null;
    for (const h of _rc.intersectObjects(this.targets, false)) { const e = h.object.userData.ent; if (e && e.alive) { best = h; break; } }
    const env = this.world.raycast(_ray, best ? best.distance : far);
    if (env && (!best || env.distance < best.distance)) return { point: env.point, distance: env.distance };
    return best ? { point: best.point, distance: best.distance } : null;
  }

  /** Muzzle approximatif dans le monde (pour les traçantes et les roquettes) */
  muzzleWorld() {
    const cam = this.camera;
    return cam.position.clone().add(new THREE.Vector3(0.18 * (1 - this.p.ads), -0.14, -0.6).applyQuaternion(cam.quaternion));
  }

  shoot(dir = null) {
    const p = this.p, w = this.w, cam = this.camera;
    p.ammo--; p.shots++;
    this.audio.play(w.sound);
    this.viewmodel.fire();
    this.recoil += (dir ? 0.4 : 1) * w.recoil * (1 - p.ads * 0.6);
    if (w.recoil >= 0.04) this.shake(w.rocket ? 0.35 : 0.2);
    const base = dir ? dir.clone() : new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion);
    // dispersion : nulle quand on vise en touchant l'écran (sauf les plombs du fusil à pompe)
    const spread = (dir && w.pellets <= 1) ? 0 : lerp(w.spread[0], w.spread[1], p.ads);
    if (w.rocket) {
      const d = this.jitter(base, spread);
      this.rockets.push(new Rocket(this, this.muzzleWorld(), d, w));
      return;
    }
    // regroupe les impacts par cible (les plombs d'un même tir s'additionnent)
    const groups = new Map();
    let envShown = 0, lastPoint = null;
    for (let i = 0; i < (w.pellets || 1); i++) {
      const d = this.jitter(base, spread);
      const { hits, env } = this.pickAll(d, w.pierce || 1);
      for (const h of hits) {
        let dmg = w.dmg;
        if (w.falloff) dmg *= clamp(1.35 - h.distance / 18, 0.3, 1);
        const key = h.ent;
        if (!groups.has(key)) groups.set(key, new Map());
        const parts = groups.get(key);
        const g = parts.get(h.part) || { h, dmg: 0 };
        g.dmg += dmg; parts.set(h.part, g);
        lastPoint = h.point;
      }
      if (!hits.length && env && envShown < 4) {
        envShown++; lastPoint = env.point;
        this.effects.burst(env.point, env.normal, w.pellets > 1 ? 3 : 6, 0xffd080, 4, 0.8);
        this.effects.spark(env.point, _v2.copy(env.normal).multiplyScalar(0.5), 0x999999, 0.5, 1);
        this.effects.hole(env.point, env.normal);
        if (env.distance < 40 && envShown === 1) this.audio.play('wall');
      }
    }
    // traçante du sniper
    if (w.pierce) this.effects.tracer(this.muzzleWorld(), lastPoint || cam.position.clone().addScaledVector(base, 120), 0xb0ffc0, 0.035, 0.2);
    let counted = false, anyTarget = false;
    for (const parts of groups.values()) {
      for (const g of parts.values()) {
        anyTarget = true;
        if (this.handleHit(g.h, g.dmg, !counted)) counted = true;
      }
    }
    if (w.pierce && groups.size >= 2) { const sp = this.toScreen(lastPoint); this.hud.floater(`TRANSPERCÉ x${groups.size}`, sp.x, sp.y - 40, 'weak'); }
    // tir dans le vide pendant un combat : le combo est perdu
    if (!anyTarget && this.state === 'combat' && p.combo > 0) p.combo = 0;
  }

  /** Applique un impact ; retourne vrai si un ennemi a été touché. `count` : compte pour la précision/le combo */
  handleHit(h, dmg = 1, count = true) {
    const ent = h.ent, p = this.p;
    const r = ent.hit(h.part, dmg, h.point);
    if (!r) return false;
    const sp = this.toScreen(h.point);
    if (r.hostage) { this.hostageHurt(ent, sp); return false; }
    if (r.item) { this.collect(r.item, sp, h.point); return false; }
    if (r.armor) {
      this.effects.burst(h.point, null, 6, 0xffffff, 5);
      this.audio.play('armor');
      if (count) p.hits++;
      if (this.armorMsgT < this.time) { this.armorMsgT = this.time + 1.2; this.hud.floater('BLINDÉ !', sp.x, sp.y, 'small'); }
      return true;
    }
    if (count) { p.hits++; p.combo++; p.maxCombo = Math.max(p.maxCombo, p.combo); }
    const mult = this.comboMult();
    if (p.combo % 5 === 0 && mult > 1) this.audio.play('combo', mult);
    this.effects.burst(h.point, null, r.weak ? 14 : 8, r.weak ? 0xfff060 : 0xffa040, 5);
    this.effects.pieces(h.point, r.weak ? 4 : 2, [0x8a94a6, 0xffc030], 0.07, 3, this.zoneFloor || 0);
    this.hud.hitmarker(r.weak);
    this.audio.play(r.weak ? 'weak' : 'hit');
    if (r.killed) this.onKill(ent, r, sp);
    else if (r.partDestroyed) {
      this.addScore(r.points, sp, `${r.partDestroyed} DÉTRUIT !`, 'weak');
      this.hud.banner(r.partDestroyed + ' HS !', '', 1.0);
    } else if (r.points && r.bossPart) this.addScore(r.points, null);
    return true;
  }

  onKill(ent, r, sp, how) {
    const p = this.p;
    p.kills++;
    let pts = r.points;
    const labels = [];
    if (r.weak) { pts += 100; p.weak++; labels.push('POINT FAIBLE'); }
    if (r.attackDur && r.aliveTime != null) {
      const k = 1 - r.aliveTime / r.attackDur;
      const speed = Math.max(0, Math.round(k * 20)) * 10;
      if (speed > 0) pts += speed;
      if (speed >= 120) labels.push('RAPIDE !');
    }
    if (how) labels.push(how);
    this.addScore(pts, sp, labels.join(' '), r.weak ? 'weak' : '');
  }

  comboMult() { return Math.min(5, 1 + Math.floor(this.p.combo / 5)); }

  addScore(pts, sp, label = '', cls = '') {
    const mult = this.comboMult();
    const total = Math.round(pts * mult);
    this.p.score += total;
    if (sp) {
      this.hud.floater(`+${total}` + (mult > 1 ? ` x${mult}` : ''), sp.x, sp.y, cls);
      if (label) this.hud.floater(label, sp.x, sp.y - 24, cls || 'small');
    }
    return total;
  }

  collect(kind, sp, point) {
    const p = this.p;
    if (kind === 'barrel') { this.addScore(50, sp, 'BOUM !'); return; }
    if (kind === 'life') { p.lives = Math.min(MAX_LIVES, p.lives + 1); this.audio.play('life'); this.hud.floater('VIE +1', sp.x, sp.y, 'good'); }
    if (kind === 'grenade') { p.grenades = Math.min(9, p.grenades + 1); this.audio.play('item'); this.hud.floater('GRENADE +1', sp.x, sp.y, 'good'); }
    if (kind === 'bonus') { this.audio.play('item'); this.p.score += 1000; this.hud.floater('BONUS +1000', sp.x, sp.y, 'weak'); }
    void point;
  }

  toScreen(p) {
    _v2.copy(p).project(this.camera);
    const w = this.app.width, h = this.app.height;
    return { x: (_v2.x + 1) / 2 * w, y: (1 - _v2.y) / 2 * h, behind: _v2.z > 1 };
  }

  throwGrenade() {
    const p = this.p;
    p.grenades--; p.throwCd = 0.8;
    this.viewmodel.throwNade(); this.audio.play('throw');
    const cam = this.camera;
    cam.getWorldDirection(_fwd);
    _ray.set(cam.position, _fwd);
    const hit = this.pickTarget(0, 0);
    const env = this.world.raycast(_ray, 40);
    let dist = 28;
    if (hit) dist = Math.min(dist, hit.distance);
    if (env) dist = Math.min(dist, env.distance - 0.2);
    const to = cam.position.clone().addScaledVector(_fwd, Math.max(3, dist));
    const from = cam.position.clone().add(new THREE.Vector3(0.25, -0.3, 0).applyQuaternion(cam.quaternion));
    this.grenadesInAir.push(new Grenade(this, from, to));
  }

  /** Explosion (grenade, baril) : dégâts de zone */
  explode(pos, radius, dmg, source) {
    this.effects.explosion(pos, radius * 0.75);
    this.audio.play('explosion');
    const d = pos.distanceTo(this.camera.position);
    this.shake(clamp(1.2 - d / 25, 0.15, 1));
    const sp = this.toScreen(pos);
    let kills = 0, touched = false;
    for (const e of [...this.entities]) {
      if (!e.alive || e.removed) continue;
      if (e.isBoss) {
        for (const id of Object.keys(e.weak)) {
          if (!e.weak[id].alive) continue;
          // roquette : seuls les points faibles proches de l'impact sont touchés
          const reach = source === 'rocket' ? radius * 0.5 + 0.8 : radius + 1.5;
          if (e.weakPos(id, _v).distanceTo(pos) < reach) {
            const r = e.hit(id, source === 'rocket' ? 6 : 5, pos.clone()); touched = true;
            if (r && r.partDestroyed) this.addScore(r.points, this.toScreen(_v), `${r.partDestroyed} DÉTRUIT !`, 'weak');
            else if (r && r.bossKill) this.onKill(e, r, sp);
          }
        }
        continue;
      }
      const c = e.chestPos; if (!c) continue;
      if (c.distanceTo(pos) > radius) continue;
      if (e.isItem) { if (e.kind === 'barrel') setTimeout(() => { if (e.alive) { const r = e.hit(); if (r) this.collect(r.item, this.toScreen(e.group.position)); } }, 120); continue; }
      const r = e.hit(e.isHostage ? 'hostage' : 'body', dmg, pos.clone());
      if (!r) continue;
      if (!r.hostage) touched = true;
      if (r.hostage) { this.hostageHurt(e, this.toScreen(c)); continue; }
      if (r.killed) { kills++; this.onKill(e, r, this.toScreen(c), source === 'grenade' ? 'GRENADE !' : source === 'rocket' ? 'ROQUETTE !' : 'EXPLOSION !'); }
    }
    if (source === 'rocket' && touched) this.p.hits++;
    if (kills >= 2) this.hud.floater(`MULTI x${kills}`, sp.x, sp.y - 50, 'weak');
  }

  shake(a) { this.shakeAmp = Math.max(this.shakeAmp, a); }

  // =================================================================== dégâts reçus
  get covered() { return this.p.cover > 0.5; }

  enemyFire(src, from, big = false) {
    const cam = this.camera;
    const target = _v.copy(cam.position).add(new THREE.Vector3(rand(-0.3, 0.3), rand(-0.5, -0.2), 0));
    if (!big) this.effects.tracer(from, target, 0xff5040, 0.07, 0.12);
    this.audio.play('enemyFire');
    if (this.covered) {
      cam.getWorldDirection(_fwd);
      const pnt = cam.position.clone().addScaledVector(_fwd, 0.9).add(new THREE.Vector3(rand(-0.4, 0.4), 0.25, 0));
      this.effects.burst(pnt, _fwd.clone().negate(), 8, 0xffe080, 3);
      this.audio.play('ricochet');
      return;
    }
    this.playerHurt(src && src.isBoss ? 'boss' : 'shot');
  }

  missileImpact(m) {
    const cam = this.camera; cam.getWorldDirection(_fwd);
    const pnt = cam.position.clone().addScaledVector(_fwd, 3);
    this.effects.explosion(pnt, 1.6);
    this.audio.play('explosion'); this.shake(0.6);
    if (!this.covered) this.playerHurt('missile');
    void m;
  }

  playerHurt(cause) {
    const p = this.p;
    if (p.invuln > 0 || this.debug.god || this.state === 'victory' || this.state === 'dead') return;
    p.lives--; p.invuln = 1.1; p.combo = 0;
    this.hud.hurt(); this.audio.play('hurt'); this.shake(1);
    if (navigator.vibrate) { try { navigator.vibrate(120); } catch (e) { /* ignore */ } }
    void cause;
    if (p.lives <= 0) this.gameOver();
  }

  hostageHurt(h, sp) {
    const p = this.p;
    p.hostHit++;
    this.hud.banner('OTAGE TOUCHÉ !', 'NE TIRE PAS SUR LES CIVILS', 1.4, true);
    this.audio.play('hostage');
    p.combo = 0;
    if (sp) this.hud.floater('-1 VIE', sp.x, sp.y, 'bad');
    if (!this.debug.god && this.state !== 'victory') {
      p.lives--; this.hud.hurt(); this.shake(0.4);
      if (p.lives <= 0) this.gameOver();
    }
  }

  onHostageSaved(h) {
    const p = this.p; p.hostSaved++;
    p.score += 1000;
    const sp = this.toScreen(h.chestPos);
    this.hud.floater('OTAGE SAUVÉ +1000', sp.x, sp.y, 'good');
    this.audio.play('saved');
  }

  gameOver() {
    this.prevState = this.state;
    this.state = 'dead';
    this.audio.play('gameover');
    this.app.onGameOver();
  }

  continueGame() {
    const p = this.p;
    p.lives = START_LIVES; p.continues++; p.invuln = 2.5; p.ammoBy = WEAPONS.map((w) => w.mag); p.ammo = this.w.mag; p.reloadT = -1; p.grenades = Math.max(p.grenades, 3);
    this.state = this.prevState || 'combat';
    // les ennemis repartent de zéro dans leur cycle d'attaque
    for (const e of this.entities) if (e.attackT != null) { e.attackT = 0; }
    if (this.boss && this.boss.attack) this.boss.attack.t = 0;
    this.hud.banner('CONTINUE !', `CRÉDIT ${p.continues}`, 1.2);
  }

  // =================================================================== boss
  onBossReady(b) { this.hud.banner(b.name, 'VISE LES CANONS ET LE LANCE-MISSILES', 2.2, true); }
  onBossPhase2() { this.hud.banner('NOYAU EXPOSÉ !', 'DÉTRUIS LE NOYAU', 2, true); this.audio.play('alarm'); }
  onBossDying() {
    // élimine les sbires restants
    for (const e of this.entities) if (e.alive && (e.kind === 'drone' || e.isMissile)) { if (e.die) e.die(); else e.hit(); }
  }
  onBossDefeated() {
    this.state = 'victory'; this.stateT = 0; this.victorySent = false;
    this.p.score += Math.max(0, Math.round((this.zone.par - this.zoneT) * 10)) * 10;
    this.hud.banner('MISSION ACCOMPLIE', `${this.boss ? this.boss.name : 'BOSS'} DÉTRUIT`, 3.5);
    this.audio.stopMusic(); this.audio.play('victory');
  }

  // =================================================================== HUD
  updateHud() {
    const p = this.p, hud = this.hud;
    hud.score(p.score); hud.lives(p.lives); hud.ammo(p.ammo, this.w.mag, p.reloadT >= 0, this.w.id); hud.weapons(p.weapon, p.ammoBy, p.ammo);
    hud.scope(this.w.id === 'sniper' && p.ads > 0.6); hud.grenades(p.grenades);
    hud.reloadHint(p.ammo === 0 && p.reloadT < 0);
    hud.crosshair(this.crossState, p.ads > 0.5, this.covered);
    hud.cover(this.covered);
    hud.combo(p.combo, this.comboMult());
    if (this.boss && !this.boss.removed && this.boss.state !== 'arrive') {
      const parts = Object.values(this.boss.weak).map((w) => ({ label: w.label, state: !w.alive ? 'done' : (w.armored ? 'armored' : '') }));
      hud.boss(true, this.boss.name, this.boss.hpRatio, parts);
    } else hud.boss(false);
    // indicateurs de menace hors écran
    const ind = [];
    if (this.state === 'combat') {
      const w = this.app.width, h = this.app.height;
      for (const e of this.entities) {
        if (!e.alive || !e.isEnemy || e.isMissile || !e.isActive || e.isBoss) continue;
        const k = e.attackT / e.attackDur; if (!(k > 0.35)) continue;
        _v2.copy(e.chestPos).project(this.camera);
        let x = _v2.x, y = _v2.y;
        if (_v2.z > 1) { x = -x; y = -y; }
        if (Math.abs(x) < 0.97 && Math.abs(y) < 0.95 && _v2.z <= 1) continue;
        const m = Math.max(Math.abs(x), Math.abs(y)) || 1; x /= m; y /= m;
        ind.push({ x: (x * 0.88 + 1) / 2 * w, y: (1 - y * 0.82) / 2 * h, a: Math.atan2(x, y) });
      }
    }
    hud.indicators(ind);
  }

  results(victory) {
    const p = this.p;
    const acc = p.shots ? p.hits / p.shots : 0;
    const accBonus = victory ? Math.round(acc * 100) * 100 : 0;
    const livesBonus = victory ? p.lives * 2000 : 0;
    const total = p.score + accBonus + livesBonus;
    let rank = 'D';
    if (victory) rank = total >= 85000 && p.continues === 0 ? 'S' : total >= 65000 ? 'A' : total >= 45000 ? 'B' : total >= 25000 ? 'C' : 'D';
    return {
      victory, score: p.score, acc: Math.round(acc * 100), accBonus, livesBonus, total, rank,
      kills: p.kills, weak: p.weak, hostSaved: p.hostSaved, hostHit: p.hostHit, maxCombo: p.maxCombo, time: p.time,
      continues: p.continues, lives: p.lives, zone: this.zoneIdx + 1, zones: this.level.zones.length,
    };
  }

  // =================================================================== rendu
  render(renderer, playing) {
    renderer.autoClear = true;
    renderer.render(this.scene, this.camera);
    if (playing) {
      renderer.autoClear = false;
      renderer.clearDepth();
      renderer.render(this.viewmodel.scene, this.viewmodel.camera);
      renderer.autoClear = true;
    }
  }

  // =================================================================== outils de test
  /** Outil de test : téléporte la caméra au début du combat de la zone i */
  debugJump(i) {
    this.clearEntities();
    for (let k = 0; k <= i; k++) {
      const z = this.level.zones[k];
      for (const id of [...(z.open || []), ...(z.openOnArrive || [])]) this.openDoor(id);
    }
    const z = this.level.zones[i];
    this.zone = z; this.zoneIdx = i; this.basePos = v3(z.pos);
    const yp = yawPitchTo(this.basePos, v3(z.look)); this.baseYaw = yp.yaw; this.basePitch = yp.pitch;
    this.aimYaw = this.aimPitch = 0;
    this.arrive();
  }

  debugAimAt(ent) {
    const ap = ent.aimPoint || ent.chestPos;
    const yp = yawPitchTo(this.camera.position, ap);
    this.aimYaw = wrapAngle(yp.yaw - this.baseYaw); this.aimPitch = yp.pitch - this.basePitch + this.p.cover * 0.1;
    this.applyCamera();
  }
}
