// Entrées : tactile multitouch (style FPS mobile), souris (pointer lock) et clavier
export class Input {
  constructor(app) {
    this.app = app;
    this.enabled = false;      // actif seulement pendant la partie
    this.aimDX = 0; this.aimDY = 0; // déplacements accumulés (px)
    this.mouseDX = 0; this.mouseDY = 0;
    this.fire = false; this.ads = false; this.cover = false;
    this.reloadPressed = false; this.grenadePressed = false;
    this.taps = [];            // tirs au toucher en attente (px écran)
    this.weaponSelect = null; this.weaponDelta = 0; this.lastWheel = 0;
    this.holdPoint = null;     // doigt maintenu sur une cible : rafale à cet endroit
    this.touches = new Map();  // identifier -> { role, x, y }
    this.keysCover = new Set();
    this.mouseFire = false; this.mouseAds = false; this.touchAds = false;
    this.isTouch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
    this.lastTouchTime = 0;
    this.locked = false;
    this.fireEls = [...document.querySelectorAll('[data-ctl=fire]')];
    this.el = {
      fire: document.getElementById('tb-fire'), ads: document.getElementById('tb-ads'), cover: document.getElementById('tb-cover'),
      reload: document.getElementById('tb-reload'), grenade: document.getElementById('tb-grenade'),
    };
    this.bind();
  }

  bind() {
    const opts = { passive: false };
    // -------- tactile
    document.addEventListener('touchstart', (e) => this.onTouchStart(e), opts);
    document.addEventListener('touchmove', (e) => this.onTouchMove(e), opts);
    document.addEventListener('touchend', (e) => this.onTouchEnd(e), opts);
    document.addEventListener('touchcancel', (e) => this.onTouchEnd(e), opts);
    // bloque zoom / gestes de Safari
    for (const ev of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(ev, (e) => e.preventDefault(), opts);
    document.addEventListener('dblclick', (e) => e.preventDefault(), opts);
    document.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('selectstart', (e) => { if (!e.target.closest || !e.target.closest('input,select')) e.preventDefault(); });

    // -------- souris
    const canvas = document.getElementById('view');
    canvas.addEventListener('mousedown', (e) => this.onMouseDown(e));
    document.addEventListener('mouseup', (e) => this.onMouseUp(e));
    document.addEventListener('mousemove', (e) => {
      if (!this.enabled || this.isTouchRecent()) return;
      // Sans verrouillage (refusé par le navigateur), la souris vise quand même.
      // Chrome envoie parfois des déplacements aberrants (surtout juste après le verrouillage) : on les ignore.
      if (this.locked && performance.now() - this.lockTime < 150) return;
      const dx = e.movementX || 0, dy = e.movementY || 0;
      if (Math.abs(dx) > 300 || Math.abs(dy) > 300) return;
      this.mouseDX += dx; this.mouseDY += dy;
    });
    document.addEventListener('pointerlockerror', () => { this.lockFailed = true; });
    document.addEventListener('pointerlockchange', () => {
      const was = this.locked;
      this.locked = document.pointerLockElement === canvas;
      if (this.locked) this.lockTime = performance.now();
      if (was && !this.locked) { this.mouseFire = false; this.mouseAds = false; this.app.onPointerLockLost(); }
    });
    // -------- clavier
    window.addEventListener('keydown', (e) => this.onKey(e, true));
    // molette : arme suivante / précédente
    window.addEventListener('wheel', (e) => {
      if (!this.enabled) return;
      const now = performance.now(); if (now - this.lastWheel < 150 || !e.deltaY) return;
      this.lastWheel = now; this.weaponDelta = e.deltaY > 0 ? 1 : -1;
    }, { passive: true });
    window.addEventListener('keyup', (e) => this.onKey(e, false));
    window.addEventListener('blur', () => this.releaseAll());
  }

  requestLock() {
    if (this.isTouchRecent()) return;
    const c = document.getElementById('view');
    try {
      const p = c.requestPointerLock && c.requestPointerLock({ unadjustedMovement: false });
      if (p && p.catch) p.catch(() => {});
    } catch (e) { /* ignore */ }
  }
  exitLock() { if (document.pointerLockElement) document.exitPointerLock(); }
  isTouchRecent() { return performance.now() - this.lastTouchTime < 1500; }

  releaseAll() {
    this.touches.clear(); this.keysCover.clear(); this.taps.length = 0; this.holdPoint = null;
    for (const el of this.fireEls || []) el.classList.remove('active');
    this.fire = false; this.mouseFire = false; this.mouseAds = false; this.cover = false;
    for (const el of Object.values(this.el)) el && el.classList.remove('active');
  }

  // ---------------------------------------------------------------- tactile
  onTouchStart(e) {
    this.lastTouchTime = performance.now();
    this.app.onUserGesture();
    const t0 = e.target;
    // dans les menus / champs de réglage, laisser le comportement natif (clic, défilement)
    const inUI = t0.closest && t0.closest('.screen:not(#layout-editor), .le-bar, button, input, select, .hud-pause');
    if (this.app.editingLayout) return; // l'éditeur utilise les Pointer Events
    if (inUI && !(t0.closest && t0.closest('.tbtn'))) return;
    e.preventDefault();
    if (!this.enabled) return;
    for (const t of e.changedTouches) {
      const btn = t.target.closest ? t.target.closest('[data-ctl]') : null;
      const ctl = btn ? btn.dataset.ctl : null;
      const rec = { role: 'none', x: t.clientX, y: t.clientY, aim: false };
      if (ctl === 'fire') { rec.role = 'fire'; rec.aim = true; btn.classList.add('active'); rec.btn = btn; }
      else if (ctl === 'cover') { rec.role = 'cover'; this.el.cover.classList.add('active'); }
      else if (ctl === 'ads') {
        rec.role = 'ads'; rec.aim = true;
        if (this.app.settings.get('adsToggle')) this.touchAds = !this.touchAds; else this.touchAds = true;
        this.el.ads.classList.add('active');
      } else if (ctl === 'reload') { rec.role = 'reload'; rec.aim = true; this.reloadPressed = true; this.el.reload.classList.add('active'); }
      else if (ctl === 'weapon') { rec.role = 'weapon'; this.weaponSelect = Number(btn.dataset.w); }
      else if (ctl === 'grenade') { rec.role = 'grenade'; rec.aim = true; this.grenadePressed = true; this.el.grenade.classList.add('active'); }
      else {
        // n'importe où ailleurs (pouce gauche ou droit) : glisser = viser
        rec.t0 = performance.now(); rec.sx = t.clientX; rec.sy = t.clientY;
        if (this.app.settings.get('tapFire')) {
          // toucher pour tirer : tir immédiat si le doigt est sur un ennemi, sinon on attend
          // de savoir si c'est un glissement (visée) ou un simple tapotement (tir à cet endroit)
          if (this.app.game.tapTargetAt(t.clientX, t.clientY)) { rec.role = 'shoot'; this.taps.push({ x: t.clientX, y: t.clientY }); }
          else rec.role = 'pending';
        } else { rec.role = 'aim'; rec.aim = true; }
      }
      this.touches.set(t.identifier, rec);
    }
    this.syncTouchState();
  }

  onTouchMove(e) {
    if (this.app.editingLayout) { if (!(e.target.closest && e.target.closest('.le-bar'))) e.preventDefault(); return; }
    const t0 = e.target;
    if (t0.closest && t0.closest('.scrollable') && !this.enabled) return; // défilement des menus
    e.preventDefault();
    if (!this.enabled) return;
    for (const t of e.changedTouches) {
      const rec = this.touches.get(t.identifier); if (!rec) continue;
      if (rec.role === 'pending' && Math.hypot(t.clientX - rec.sx, t.clientY - rec.sy) > 10) { rec.role = 'aim'; rec.aim = true; }
      if (rec.aim) { this.aimDX += t.clientX - rec.x; this.aimDY += t.clientY - rec.y; }
      rec.x = t.clientX; rec.y = t.clientY;
    }
  }

  onTouchEnd(e) {
    this.lastTouchTime = performance.now();
    this.app.onUserGesture(); // iOS : touchend est le geste le plus fiable pour l'audio
    if (this.app.editingLayout) return;
    const t0 = e.target;
    const inUI = t0.closest && t0.closest('.screen, button, input, select, .le-bar');
    for (const t of e.changedTouches) {
      const rec = this.touches.get(t.identifier); if (!rec) continue;
      this.touches.delete(t.identifier);
      if (rec.role === 'pending' && performance.now() - rec.t0 < 400) this.taps.push({ x: t.clientX, y: t.clientY });
      if (rec.role === 'ads' && !this.app.settings.get('adsToggle')) this.touchAds = false;
    }
    if (!inUI || this.enabled) { if (e.cancelable && !inUI) e.preventDefault(); }
    this.syncTouchState();
  }

  syncTouchState() {
    let fire = false, cover = false, ads = false, rel = false, gre = false;
    this.holdPoint = null;
    for (const r of this.touches.values()) {
      if (r.role === 'shoot') this.holdPoint = r;
      if (r.role === 'fire') fire = true; if (r.role === 'cover') cover = true; if (r.role === 'ads') ads = true;
      if (r.role === 'reload') rel = true; if (r.role === 'grenade') gre = true;
    }
    this.touchFire = fire; this.touchCover = cover;
    for (const el of this.fireEls) el.classList.toggle('active', [...this.touches.values()].some((r) => r.btn === el)); this.el.cover.classList.toggle('active', cover);
    this.el.ads.classList.toggle('active', ads); this.el.reload.classList.toggle('active', rel); this.el.grenade.classList.toggle('active', gre);
    this.el.ads.classList.toggle('on', this.touchAds);
  }

  // ---------------------------------------------------------------- souris / clavier
  onMouseDown(e) {
    if (this.isTouchRecent()) return;
    this.app.onUserGesture();
    if (!this.enabled) return;
    // on tente le verrouillage, mais le clic tire quand même (si le navigateur le refuse, on reste jouable)
    if (!this.locked) this.requestLock();
    if (e.button === 0) this.mouseFire = true;
    if (e.button === 2) this.mouseAds = true;
  }
  onMouseUp(e) {
    if (e.button === 0) this.mouseFire = false;
    if (e.button === 2) this.mouseAds = false;
  }
  onKey(e, down) {
    if (e.target && e.target.closest && e.target.closest('input, select')) return;
    const k = e.code;
    if (down) this.app.onUserGesture();
    if (k === 'Space' || k === 'ControlLeft' || k === 'ControlRight' || k === 'ShiftLeft' || k === 'KeyC') {
      if (down) this.keysCover.add(k); else this.keysCover.delete(k);
      if (this.enabled) e.preventDefault();
    }
    if (!down) return;
    if (k === 'KeyR') this.reloadPressed = true;
    if (k === 'KeyG') this.grenadePressed = true;
    if (this.enabled) {
      // touches 1 à 5 (rangée du haut, même en AZERTY) ou pavé numérique ; Tab = arme suivante
      if (/^Digit[1-5]$/.test(k)) this.weaponSelect = Number(k.slice(5)) - 1;
      if (/^Numpad[1-5]$/.test(k)) this.weaponSelect = Number(k.slice(6)) - 1;
      if (k === 'Tab') { this.weaponDelta = e.shiftKey ? -1 : 1; e.preventDefault(); }
    }
    if (k === 'Escape' || k === 'KeyP') this.app.onPauseKey();
    if (k === 'Enter') this.app.onEnterKey();
    if (k === 'KeyF' && !this.enabled) { /* rien */ }
  }

  /** État consolidé lu par le jeu à chaque image */
  poll() {
    this.fire = !!(this.touchFire || this.mouseFire);
    this.cover = !!(this.touchCover || this.keysCover.size > 0);
    this.ads = !!(this.touchAds || this.mouseAds);
    const r = { touchDX: this.aimDX, touchDY: this.aimDY, mouseDX: this.mouseDX, mouseDY: this.mouseDY, reload: this.reloadPressed, grenade: this.grenadePressed, taps: this.taps.splice(0), weaponSelect: this.weaponSelect, weaponDelta: this.weaponDelta };
    this.weaponSelect = null; this.weaponDelta = 0;
    this.aimDX = this.aimDY = this.mouseDX = this.mouseDY = 0;
    this.reloadPressed = this.grenadePressed = false;
    return r;
  }
  resetAds() { this.touchAds = false; this.mouseAds = false; this.el.ads && this.el.ads.classList.remove('on'); }
}
