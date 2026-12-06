// Point d'entrée : boucle principale, écrans, menus, réglages
import * as THREE from 'three';
import { Game } from './game.js';
import { Hud } from './hud.js';
import { Audio } from './audio.js';
import { Input } from './input.js';
import { Settings, buildSettingsForm, BASE_SIZE } from './settings.js';
import { Scores } from './scores.js';
import { LEVELS } from './levels/index.js';
import { fmtScore, fmtTime, clamp } from './util.js';

const $ = (id) => document.getElementById(id);
const SCREENS = ['screen-title', 'screen-menu', 'screen-levels', 'screen-help', 'screen-scores', 'screen-settings', 'screen-pause', 'screen-continue', 'screen-results', 'layout-editor'];
window.__errors = [];

class App {
  constructor() {
    this.settings = new Settings();
    this.scoreTables = {};
    this.scoresView = 0; // niveau affiché dans l'écran des records
    this.audio = new Audio();
    this.audio.sfxVol = this.settings.get('sfxVolume'); this.audio.musicVol = this.settings.get('musicVolume');
    this.hud = new Hud();
    this.input = new Input(this);
    this.layoutEditor = new LayoutEditor(this);
    this.state = 'loading';
    this.editingLayout = false;
    this.settingsReturn = 'screen-menu';
    this.width = window.innerWidth; this.height = window.innerHeight;

    const canvas = $('view');
    const dpr = window.devicePixelRatio || 1;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: dpr < 1.75, powerPreference: 'high-performance', stencil: false });
    this.renderer.setClearColor(0x000000);
    this.maxPR = Math.min(dpr, 2);
    this.pixelRatio = this.settings.get('quality') === 'low' ? Math.min(1, dpr) : this.maxPR;
    this.fpsFrames = 0; this.fpsTime = 0; this.fps = 60; this.slowSecs = 0; this.fastSecs = 0;

    this.game = new Game(this, LEVELS[0]);
    this.resize();
    this.game.prewarm(this.renderer);
    this.applyLayout();
    this.bindUI();
    this.settings.onChange((k) => this.onSetting(k));

    window.addEventListener('resize', () => this.resize());
    window.addEventListener('orientationchange', () => setTimeout(() => this.resize(), 250));
    if (window.visualViewport) window.visualViewport.addEventListener('resize', () => this.resize());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { if (this.state === 'playing') this.pause(); this.audio.suspend(); }
      else if (this.state !== 'paused') this.audio.resume();
    });

    this.hud.hi(this.scores.best);
    this.clock = { last: performance.now(), getDelta() { const n = performance.now(); const d = (n - this.last) / 1000; this.last = n; return d; } };
    this.renderer.setAnimationLoop(() => this.frame());
    $('loading').classList.add('hidden');
    this.showTitle();
    if (/iPhone|iPad|iPod/.test(navigator.userAgent) && !navigator.standalone) $('install-hint').classList.remove('hidden');
  }

  // ---------------------------------------------------------------- boucle
  frame() {
    let dt = this.clock.getDelta();
    if (dt > 0.1) dt = 0.1; // après une pause / onglet masqué
    dt *= this.timeScale || 1; // accéléré uniquement par les tests automatisés
    const playing = this.state === 'playing';
    try {
      if (playing) this.game.update(dt);
      else if (this.state === 'continue' || this.state === 'paused' || this.state === 'results') { /* image figée */ }
      else this.game.updateAttract(dt);
      this.game.render(this.renderer, playing || this.state === 'paused' || this.state === 'continue');
    } catch (e) {
      console.error(e); window.__errors.push(String(e && e.stack || e));
    }
    this.measure(dt);
  }

  measure(dt) {
    this.fpsFrames++; this.fpsTime += dt;
    if (this.fpsTime >= 1) {
      this.fps = Math.round(this.fpsFrames / this.fpsTime);
      this.fpsFrames = 0; this.fpsTime = 0;
      this.hud.fps(`${this.fps} FPS · x${this.pixelRatio.toFixed(2)}`, this.settings.get('showFps'));
      // résolution dynamique pour viser 60 fps
      if (this.settings.get('quality') === 'auto' && this.state === 'playing' && !document.hidden) {
        if (this.fps < 50) { this.slowSecs++; this.fastSecs = 0; } else if (this.fps >= 58) { this.fastSecs++; this.slowSecs = 0; } else { this.slowSecs = 0; this.fastSecs = 0; }
        if (this.slowSecs >= 2 && this.pixelRatio > 1) { this.pixelRatio = Math.max(1, this.pixelRatio - 0.25); this.slowSecs = 0; this.resize(); }
        if (this.fastSecs >= 8 && this.pixelRatio < this.maxPR) { this.pixelRatio = Math.min(this.maxPR, this.pixelRatio + 0.25); this.fastSecs = 0; this.resize(); }
      }
    }
  }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.width = w; this.height = h;
    const q = this.settings.get('quality');
    if (q === 'high') this.pixelRatio = this.maxPR; else if (q === 'low') this.pixelRatio = Math.min(1, window.devicePixelRatio || 1);
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setSize(w, h, false);
    this.game.setAspect(w / h);
    this.applyLayout();
  }

  // ---------------------------------------------------------------- écrans
  show(id) {
    for (const s of SCREENS) $(s).classList.toggle('hidden', s !== id);
  }
  showTitle() {
    this.state = 'title'; this.show('screen-title');
    this.hud.show(false); this.input.enabled = false;
    $('insert-coin').classList.remove('hidden'); $('credits').classList.add('hidden');
    this.coinInserted = false;
    if (this.audio.ok) this.audio.playMusic('title');
  }
  showMenu() {
    this.state = 'menu'; this.show('screen-menu'); this.hud.show(false); this.input.enabled = false;
    this.audio.playMusic('title');
  }

  onUserGesture() {
    if (!this.audio.unlocked || !this.audio.ok) {
      this.audio.unlock();
      if (this.audio.ctx && (this.state === 'title' || this.state === 'menu')) this.audio.playMusic('title');
    }
  }

  insertCoin() {
    if (this.coinInserted) return;
    this.coinInserted = true;
    this.onUserGesture();
    this.audio.play('coin');
    $('insert-coin').classList.add('hidden'); $('credits').classList.remove('hidden');
    setTimeout(() => this.showMenu(), 650);
  }

  bindUI() {
    $('screen-title').addEventListener('click', () => this.insertCoin());
    document.addEventListener('click', (e) => {
      const b = e.target.closest && e.target.closest('[data-act]'); if (!b) return;
      this.onUserGesture();
      this.audio.play('select');
      this.action(b.dataset.act, b);
    });
    $('btn-pause').addEventListener('click', (e) => { e.stopPropagation(); if (this.state === 'playing') this.pause(); });
    $('screen-continue').addEventListener('click', (e) => { if (!e.target.closest('[data-act]')) this.doContinue(); });
    buildSettingsForm($('settings-form'), this.settings);
  }

  /** Records du niveau courant */
  get scores() { return this.scoresFor(this.levelIndex); }
  scoresFor(i) {
    const id = LEVELS[i].id;
    if (!this.scoreTables[id]) this.scoreTables[id] = new Scores(id);
    return this.scoreTables[id];
  }
  get levelIndex() { return Math.max(0, LEVELS.indexOf(this.game.level)); }

  showScores(i, highlight = -1) {
    this.scoresView = i;
    $('scores-level').textContent = `MISSION ${i + 1} — ${LEVELS[i].name}`;
    this.scoresFor(i).render($('scores-table'), highlight);
    this.show('screen-scores');
  }

  /** Écran de choix de la mission */
  showLevels() {
    this.state = 'menu';
    const list = $('level-list'); list.innerHTML = '';
    LEVELS.forEach((L, i) => {
      const b = document.createElement('button'); b.className = 'level-card'; b.dataset.act = 'level'; b.dataset.level = i;
      b.style.setProperty('--c', L.color || '#29f0ff');
      const best = this.scoresFor(i).list.find((e) => e.date);
      const add = (cls, txt) => { const d = document.createElement('div'); d.className = cls; d.textContent = txt; b.appendChild(d); return d; };
      add('lc-num', `MISSION ${i + 1}`);
      add('lc-stars', '★'.repeat(L.stars || i + 1));
      add('lc-name', L.name);
      add('lc-desc', L.description || '');
      add('lc-boss', 'BOSS : ' + (L.zones[L.zones.length - 1].boss || {}).name);
      add('lc-best', best ? `RECORD ${String(best.score).padStart(7, '0')}` : 'RECORD —');
      list.appendChild(b);
    });
    this.show('screen-levels');
  }

  /** Charge (si besoin) puis lance la mission i */
  playLevel(i) {
    if (i < 0 || i >= LEVELS.length) return;
    if (this.game.level === LEVELS[i]) { this.startGame(); return; }
    $('loading').classList.remove('hidden');
    this.show(null);
    // laisse le navigateur afficher « CHARGEMENT » avant le travail synchrone
    setTimeout(() => {
      try { this.loadLevel(i); } catch (e) { console.error(e); window.__errors.push(String(e && e.stack || e)); }
      $('loading').classList.add('hidden');
      this.startGame();
    }, 40);
  }

  loadLevel(i) {
    const old = this.game;
    old.clearEntities();
    const dispose = (root) => root.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose());
    });
    dispose(old.scene); dispose(old.viewmodel.scene);
    this.renderer.renderLists.dispose();
    this.game = new Game(this, LEVELS[i]);
    this.resize();
    this.game.prewarm(this.renderer);
  }

  action(act, el) {
    switch (act) {
      case 'play': this.showLevels(); break;
      case 'level': this.playLevel(Number(el.dataset.level)); break;
      case 'next': this.playLevel(this.levelIndex + 1); break;
      case 'scores-prev': this.showScores((this.scoresView + LEVELS.length - 1) % LEVELS.length); break;
      case 'scores-next': this.showScores((this.scoresView + 1) % LEVELS.length); break;
      case 'settings':
        this.settingsReturn = this.state === 'paused' ? 'screen-pause' : 'screen-menu';
        buildSettingsForm($('settings-form'), this.settings);
        this.show('screen-settings'); break;
      case 'scores': this.showScores(this.levelIndex); break;
      case 'help': this.show('screen-help'); break;
      case 'back':
        if (this.state === 'paused' && this.settingsReturn === 'screen-pause') this.show('screen-pause');
        else this.showMenu();
        break;
      case 'reset-settings': this.settings.reset(); buildSettingsForm($('settings-form'), this.settings); break;
      case 'layout': this.layoutEditor.open(); break;
      case 'le-reset': this.settings.resetLayout(); this.applyLayout(); break;
      case 'le-done': this.layoutEditor.close(); break;
      case 'resume': this.resume(); break;
      case 'quit': this.quit(); break;
      case 'giveup': this.endContinue(); break;
      case 'replay': this.startGame(); break;
      case 'menu': this.quit(); break;
      case 'save-name': this.saveName(); break;
      default: break;
    }
  }

  onSetting(k) {
    if (k === 'sfxVolume' || k === 'musicVolume') this.audio.setVolumes(this.settings.get('sfxVolume'), this.settings.get('musicVolume'));
    if (k === 'quality') this.resize();
    if (k === 'buttonScale' || k === 'buttonOpacity' || k === 'layout' || k === 'touchControls' || k === 'leftFire') this.applyLayout();
  }

  get useTouchControls() {
    const t = this.settings.get('touchControls');
    return t === 'on' || (t === 'auto' && this.input.isTouch);
  }

  /** Place les boutons tactiles selon la disposition enregistrée et les zones sûres */
  applyLayout() {
    const safe = this.safeInsets();
    const W = this.width - safe.l - safe.r, H = this.height - safe.t - safe.b;
    const lay = this.settings.get('layout'), sc = this.settings.get('buttonScale');
    const op = this.settings.get('buttonOpacity');
    for (const k of Object.keys(BASE_SIZE)) {
      const el = $('tb-' + k); if (!el) continue;
      const L = lay[k] || { x: 0.5, y: 0.5, s: 1 };
      const size = Math.round(BASE_SIZE[k] * sc * (L.s || 1) * clamp(this.height / 390, 0.8, 1.4));
      const x = safe.l + clamp(L.x, 0, 1) * W, y = safe.t + clamp(L.y, 0, 1) * H;
      el.style.width = el.style.height = size + 'px';
      el.style.left = clamp(x, safe.l + size / 2, this.width - safe.r - size / 2) + 'px';
      el.style.top = clamp(y, safe.t + size / 2, this.height - safe.b - size / 2) + 'px';
      el.style.opacity = op;
      el.style.fontSize = Math.max(10, Math.round(size * (k === 'fire' || k === 'fire2' ? 0.17 : 0.18))) + 'px';
      if (k === 'fire2') el.classList.toggle('hidden', !this.settings.get('leftFire'));
    }
    $('touch-controls').classList.toggle('hidden', !(this.useTouchControls || this.editingLayout));
  }

  safeInsets() {
    if (!this.probe) {
      const p = document.createElement('div');
      p.style.cssText = 'position:fixed;left:0;top:0;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)';
      document.body.appendChild(p); this.probe = p;
    }
    const cs = getComputedStyle(this.probe);
    return { t: parseFloat(cs.paddingTop) || 0, r: parseFloat(cs.paddingRight) || 0, b: parseFloat(cs.paddingBottom) || 0, l: parseFloat(cs.paddingLeft) || 0 };
  }

  // ---------------------------------------------------------------- partie
  startGame() {
    this.onUserGesture();
    this.show(null); this.hud.show(true);
    this.applyLayout();
    this.state = 'playing';
    this.input.releaseAll(); this.input.enabled = true;
    this.game.start();
    this.hud.hi(this.scores.best);
    if (this.input.isTouch) {
      const el = document.documentElement;
      if (document.fullscreenEnabled && !document.fullscreenElement && el.requestFullscreen) {
        el.requestFullscreen({ navigationUI: 'hide' }).then(() => { try { screen.orientation.lock('landscape').catch(() => {}); } catch (e) { /* ignore */ } }).catch(() => {});
      }
    } else this.input.requestLock();
  }

  pause() {
    if (this.state !== 'playing') return;
    this.state = 'paused'; this.game.paused = true;
    this.input.enabled = false; this.input.releaseAll(); this.input.exitLock();
    this.show('screen-pause');
  }
  resume() {
    if (this.state !== 'paused') return;
    this.audio.resume();
    this.show(null); this.state = 'playing'; this.game.paused = false;
    this.input.releaseAll(); this.input.enabled = true;
    this.clock.getDelta();
    if (!this.input.isTouchRecent()) this.input.requestLock();
  }
  quit() {
    this.game.clearEntities(); this.game.effects.clear(); this.game.paused = false;
    this.input.exitLock(); this.hud.hideBanner();
    this.audio.stopMusic();
    this.showMenu();
  }
  onPauseKey() {
    if (this.state === 'playing') this.pause();
    else if (this.state === 'paused') this.resume();
  }
  onEnterKey() {
    if (this.state === 'title') this.insertCoin();
    else if (this.state === 'continue') this.doContinue();
  }
  onPointerLockLost() { if (this.state === 'playing') this.pause(); }

  // ---------------------------------------------------------------- game over / continue
  onGameOver() {
    this.state = 'continue'; this.input.enabled = false; this.input.releaseAll(); this.input.exitLock();
    this.audio.stopMusic();
    this.show('screen-continue');
    this.contN = 9; $('cont-count').textContent = this.contN;
    clearInterval(this.contTimer);
    this.contTimer = setInterval(() => {
      this.contN--; this.audio.play('tick');
      $('cont-count').textContent = Math.max(0, this.contN);
      if (this.contN < 0) this.endContinue();
    }, 1000);
  }
  doContinue() {
    if (this.state !== 'continue') return;
    clearInterval(this.contTimer);
    this.audio.play('coin');
    this.show(null); this.state = 'playing'; this.input.enabled = true;
    this.game.continueGame();
    this.audio.playMusic(this.game.boss && !this.game.boss.removed ? 'boss' : 'stage');
    if (!this.input.isTouchRecent()) this.input.requestLock();
    this.clock.getDelta();
  }
  endContinue() {
    clearInterval(this.contTimer);
    if (this.state !== 'continue') return;
    this.showResults(this.game.results(false));
  }

  onLevelComplete(res) { this.input.exitLock(); this.showResults(res); }

  showResults(r) {
    this.state = 'results'; this.input.enabled = false; this.input.releaseAll();
    this.hud.show(false); this.hud.hideBanner();
    this.show('screen-results');
    this.lastResult = r;
    $('res-title').textContent = r.victory ? 'MISSION ACCOMPLIE' : 'GAME OVER';
    const lines = [
      ['SCORE', fmtScore(r.score)],
      ...(r.victory ? [[`PRÉCISION ${r.acc}%`, '+' + r.accBonus], [`VIES RESTANTES ${r.lives}`, '+' + r.livesBonus]] : [['PRÉCISION', r.acc + '%'], ['ZONE ATTEINTE', `${r.zone}/${r.zones}`]]),
      ['ROBOTS DÉTRUITS', r.kills], ['POINTS FAIBLES', r.weak], ['OTAGES SAUVÉS', `${r.hostSaved}` + (r.hostHit ? ` (touchés : ${r.hostHit})` : '')],
      ['COMBO MAX', r.maxCombo], ['TEMPS', fmtTime(r.time)], ['CONTINUES', r.continues],
    ];
    const box = $('res-lines'); box.innerHTML = '';
    lines.forEach(([a, b], i) => {
      const d = document.createElement('div'); d.className = 'res-line'; d.style.animationDelay = (i * 0.12) + 's';
      const s1 = document.createElement('span'); s1.textContent = a; const s2 = document.createElement('span'); s2.textContent = b;
      d.append(s1, s2); box.appendChild(d);
    });
    $('res-total').textContent = 'TOTAL ' + fmtScore(r.total);
    $('btn-next').classList.toggle('hidden', !(r.victory && this.levelIndex + 1 < LEVELS.length));
    $('res-rank').innerHTML = r.victory ? `RANG <b>${r.rank}</b>` : '';
    const ne = $('name-entry');
    if (this.scores.qualifies(r.total)) {
      ne.classList.remove('hidden'); $('res-btns').classList.add('hidden');
      this.nameEntry = new NameEntry($('name-entry').querySelector('.ne-letters'), this.scores.lastName(), this);
    } else {
      ne.classList.add('hidden'); $('res-btns').classList.remove('hidden'); this.nameEntry = null;
    }
    if (r.victory) this.audio.play('victory'); else this.audio.play('gameover');
  }

  saveName() {
    if (!this.nameEntry) return;
    const r = this.lastResult;
    const idx = this.scores.add({ name: this.nameEntry.value, score: r.total, acc: r.acc });
    this.nameEntry.destroy(); this.nameEntry = null;
    $('name-entry').classList.add('hidden'); $('res-btns').classList.remove('hidden');
    this.hud.hi(this.scores.best);
    this.state = 'menu';
    this.showScores(this.levelIndex, idx);
  }
}

/** Saisie des initiales façon borne d'arcade */
class NameEntry {
  constructor(el, initial, app) {
    this.el = el; this.app = app; this.letters = (initial + 'AAA').slice(0, 3).toUpperCase().split(''); this.cur = 0;
    this.chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-.★'.split('');
    this.render();
    this.onKey = (e) => {
      const k = e.key.toUpperCase();
      if (/^[A-Z0-9]$/.test(k)) { this.letters[this.cur] = k; this.cur = Math.min(2, this.cur + 1); this.render(); }
      else if (e.key === 'ArrowUp') this.step(this.cur, 1); else if (e.key === 'ArrowDown') this.step(this.cur, -1);
      else if (e.key === 'ArrowLeft') { this.cur = Math.max(0, this.cur - 1); this.render(); }
      else if (e.key === 'ArrowRight') { this.cur = Math.min(2, this.cur + 1); this.render(); }
      else if (e.key === 'Backspace') { this.cur = Math.max(0, this.cur - 1); this.render(); }
      else if (e.key === 'Enter') app.saveName();
    };
    window.addEventListener('keydown', this.onKey);
  }
  get value() { return this.letters.join(''); }
  step(i, d) {
    const idx = this.chars.indexOf(this.letters[i]);
    this.letters[i] = this.chars[(idx + d + this.chars.length) % this.chars.length];
    this.cur = i; this.app.audio.play('blip'); this.render();
  }
  render() {
    this.el.innerHTML = '';
    this.letters.forEach((c, i) => {
      const slot = document.createElement('div'); slot.className = 'ne-slot' + (i === this.cur ? ' cur' : '');
      const up = document.createElement('button'); up.textContent = '▲'; up.addEventListener('click', () => this.step(i, 1));
      const ch = document.createElement('div'); ch.textContent = c; ch.addEventListener('click', () => { this.cur = i; this.render(); });
      const dn = document.createElement('button'); dn.textContent = '▼'; dn.addEventListener('click', () => this.step(i, -1));
      slot.append(up, ch, dn); this.el.appendChild(slot);
    });
  }
  destroy() { window.removeEventListener('keydown', this.onKey); }
}

/** Éditeur de disposition : glisser les boutons, régler leur taille */
class LayoutEditor {
  constructor(app) {
    this.app = app; this.sel = 'fire'; this.drag = null;
    this.slider = $('le-size');
    this.slider.addEventListener('input', () => {
      const lay = structuredClone(this.app.settings.get('layout'));
      lay[this.sel].s = Number(this.slider.value); this.app.settings.set('layout', lay);
    });
    document.addEventListener('pointerdown', (e) => this.down(e));
    document.addEventListener('pointermove', (e) => this.move(e));
    document.addEventListener('pointerup', () => this.up());
    document.addEventListener('pointercancel', () => this.up());
  }
  open() {
    this.app.editingLayout = true; this.prevState = this.app.state; this.app.state = 'layout';
    document.body.classList.add('editing');
    this.app.show('layout-editor'); this.app.hud.show(true);
    for (const id of ['hud-top-left', 'hud-top-right', 'hud-bottom', 'crosshair']) $(id).style.visibility = 'hidden';
    this.app.applyLayout(); this.select(this.sel);
  }
  close() {
    this.app.editingLayout = false; document.body.classList.remove('editing');
    for (const id of ['hud-top-left', 'hud-top-right', 'hud-bottom', 'crosshair']) $(id).style.visibility = '';
    document.querySelectorAll('.tbtn').forEach((b) => b.classList.remove('le-sel'));
    this.app.hud.show(false); this.app.state = this.prevState === 'paused' ? 'paused' : 'menu';
    this.app.applyLayout();
    if (this.prevState === 'paused') { this.app.hud.show(true); this.app.show('screen-pause'); } else this.app.show('screen-settings');
  }
  select(k) {
    this.sel = k;
    document.querySelectorAll('.tbtn').forEach((b) => b.classList.toggle('le-sel', b.id === 'tb-' + k));
    this.slider.value = (this.app.settings.get('layout')[k] || { s: 1 }).s || 1;
  }
  down(e) {
    if (!this.app.editingLayout) return;
    const b = e.target.closest && e.target.closest('.tbtn'); if (!b) return;
    e.preventDefault();
    const k = b.id.replace('tb-', ''); this.select(k);
    this.drag = { k, id: e.pointerId };
  }
  move(e) {
    if (!this.drag || e.pointerId !== this.drag.id) return;
    const safe = this.app.safeInsets();
    const W = this.app.width - safe.l - safe.r, H = this.app.height - safe.t - safe.b;
    const lay = structuredClone(this.app.settings.get('layout'));
    lay[this.drag.k].x = clamp((e.clientX - safe.l) / W, 0, 1);
    lay[this.drag.k].y = clamp((e.clientY - safe.t) / H, 0, 1);
    this.app.settings.v.layout = lay; this.app.applyLayout();
  }
  up() { if (this.drag) { this.drag = null; this.app.settings.set('layout', this.app.settings.v.layout); } }
  onTouchStart() {} onTouchMove() {} onTouchEnd() {}
}

// ---------------------------------------------------------------- démarrage
function hasWebGL() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; }
}
function fatal(e) {
  const el = $('error'); el.classList.remove('hidden'); el.innerHTML = '';
  const msg = document.createElement('div');
  if (!hasWebGL()) {
    msg.textContent = 'WebGL est indisponible dans ce navigateur, le jeu ne peut pas s’afficher.\n\n' +
      '1. Quitter complètement Chrome (Cmd+Q) et le rouvrir : après un plantage graphique, Chrome coupe WebGL jusqu’au redémarrage.\n' +
      '2. Chrome : Réglages → Système → activer « Utiliser l’accélération graphique si disponible », puis relancer.\n' +
      '3. Vérifier chrome://gpu : si « WebGL » indique « Disabled » ou « Unavailable », ouvrir chrome://flags/#ignore-gpu-blocklist, choisir « Enabled », relancer.\n' +
      '4. Ou essayer un autre navigateur (Safari, Firefox).';
  } else {
    msg.textContent = 'Erreur au démarrage :\n' + (e && e.stack || e) +
      '\n\nUne ancienne version du jeu est peut-être restée en cache : touche le bouton ci-dessous.';
  }
  const btn = document.createElement('button'); btn.className = 'mbtn primary'; btn.textContent = 'VIDER LE CACHE ET RECHARGER';
  btn.style.marginTop = '16px';
  btn.addEventListener('click', async () => {
    try {
      if (navigator.serviceWorker) for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister();
      if (window.caches) for (const k of await caches.keys()) await caches.delete(k);
    } catch (err) { /* ignore */ }
    location.reload();
  });
  el.append(msg, btn);
}
window.addEventListener('error', (e) => { window.__errors.push(String(e.message)); });
window.addEventListener('unhandledrejection', (e) => { window.__errors.push(String(e.reason)); });

try {
  window.__RS = new App();
} catch (e) { console.error(e); fatal(e); }

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  const hadController = !!navigator.serviceWorker.controller;
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {}));
  // nouvelle version installée : on recharge tant qu'on est sur l'écran titre / menu
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    const st = window.__RS && window.__RS.state;
    if (hadController && (!st || st === 'title' || st === 'menu' || st === 'loading')) location.reload();
  });
}
