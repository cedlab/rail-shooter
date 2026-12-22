// Interface de jeu (DOM) : score, vies, munitions, messages, textes flottants
import { fmtScore } from './util.js';
import { WEAPONS } from './weapons.js';

// Récupère un élément ; s'il manque (ancienne page en cache), on le crée pour ne pas planter
const $ = (id) => {
  let el = document.getElementById(id);
  if (!el) { el = document.createElement('div'); el.id = id; (document.getElementById('hud') || document.body).appendChild(el); }
  return el;
};

export class Hud {
  constructor() {
    this.root = $('hud');
    this.el = {
      score: $('hud-score'), hi: $('hud-hi'), lives: $('hud-lives'), ammo: $('hud-ammo'), grenades: $('hud-grenades'),
      reload: $('hud-reload'), cross: $('crosshair'), hitm: $('hitmarker'), flash: $('flash'), coverV: $('cover-vignette'),
      coverL: $('cover-label'), banner: $('banner'), bMain: $('banner-main'), bSub: $('banner-sub'), floaters: $('floaters'),
      combo: $('hud-combo'), comboN: $('hud-combo-n'), comboX: $('hud-combo-x'), boss: $('hud-boss'), bossFill: $('hud-boss-fill'),
      bossParts: $('hud-boss-parts'), bossName: $('hud-boss-name'), fps: $('fps'), weapons: $('hud-weapons'), scope: $('scope'), wname: $('weapon-name'), indicators: $('indicators'), grenadeN: $('tb-grenade-n'),
    };
    this.cache = {};
    this.floaterPool = [];
    for (let i = 0; i < 24; i++) {
      const d = document.createElement('div'); d.className = 'floater'; d.style.display = 'none';
      this.el.floaters.appendChild(d); this.floaterPool.push({ d, t: 0 });
    }
    this.indPool = [];
    for (let i = 0; i < 6; i++) { const d = document.createElement('div'); d.className = 'indicator'; d.style.display = 'none'; this.el.indicators.appendChild(d); this.indPool.push(d); }
    this.bannerTimer = null;
    this.tapPool = [];
    const tm = $('tapmarks');
    for (let i = 0; i < 6; i++) { const d = document.createElement('div'); d.className = 'tapmark'; tm.appendChild(d); this.tapPool.push(d); }
    this.tapIdx = 0;
  }

  show(v) { this.root.classList.toggle('hidden', !v); }

  set(key, val, fn) { if (this.cache[key] !== val) { this.cache[key] = val; fn(val); } }

  score(v) { this.set('score', v, (x) => { this.el.score.textContent = fmtScore(x); }); }
  hi(v) { this.set('hi', v, (x) => { this.el.hi.textContent = fmtScore(x); }); }
  lives(n) {
    this.set('lives', n, (x) => {
      const total = Math.max(5, x);
      let h = ''; for (let i = 0; i < total; i++) h += `<i class="${i < x ? '' : 'lost'}"></i>`;
      this.el.lives.innerHTML = h;
    });
  }
  ammo(n, max, reloading, kind = 'blaster') {
    this.set('ammo', n + '/' + max + (reloading ? 'r' : '') + kind, () => {
      const a = this.el.ammo; a.className = 'k-' + kind;
      if (max > 14) { // chargeur long : compteur + jauge
        a.innerHTML = `<span class="ammo-num">${n}<small>/${max}</small></span><span class="ammo-bar"><span style="width:${(n / max) * 100}%"></span></span>`;
      } else {
        let h = ''; for (let i = 0; i < max; i++) h += `<i class="${i < n ? '' : 'empty'}"></i>`;
        a.innerHTML = h;
      }
      a.classList.toggle('reloading', !!reloading);
    });
  }

  /** Barre de sélection des armes (toucher une case pour changer d'arme) */
  weapons(cur, ammoBy, ammoCur) {
    const el = this.el.weapons;
    if (!this.wslots) {
      el.innerHTML = '';
      this.wslots = WEAPONS.map((w, i) => {
        const d = document.createElement('div'); d.className = 'wslot'; d.dataset.ctl = 'weapon'; d.dataset.w = i;
        d.style.setProperty('--c', w.color);
        d.innerHTML = `<i>${w.icon || ''}</i><span>${w.short}</span><b>${i + 1}</b>`;
        d.addEventListener('click', () => { if (window.__RS && window.__RS.state === 'playing') window.__RS.game.selectWeapon(i); });
        el.appendChild(d); return d;
      });
    }
    this.set('wcur', cur, () => this.wslots.forEach((d, i) => d.classList.toggle('on', i === cur)));
    void ammoBy; void ammoCur;
  }

  /** Nom de l'arme au centre de l'écran lors d'un changement */
  weaponName(w) {
    const el = this.el.wname;
    el.textContent = w.name; el.style.color = w.color;
    el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  }

  scope(on) { this.set('scope', on, (v) => { this.el.scope.classList.toggle('on', v); this.el.cross.classList.toggle('hidden', v); }); }
  grenades(n) {
    this.set('gren', n, (x) => {
      let h = ''; for (let i = 0; i < Math.max(3, x); i++) h += `<i class="${i < x ? '' : 'empty'}"></i>`;
      this.el.grenades.innerHTML = h; this.el.grenadeN.textContent = x;
    });
  }
  reloadHint(v) { this.set('rh', v, (x) => this.el.reload.classList.toggle('hidden', !x)); }
  crosshair(state, ads, covered) {
    this.set('cross', state + ads + covered, () => {
      const c = this.el.cross;
      c.classList.toggle('on-enemy', state === 'enemy'); c.classList.toggle('on-hostage', state === 'hostage');
      c.classList.toggle('ads', !!ads); c.classList.toggle('covered', !!covered);
    });
  }
  cover(v) {
    this.set('cover', v, (x) => { this.el.coverV.classList.toggle('on', x); this.el.coverL.classList.toggle('on', x); });
  }
  hitmarker(weak) {
    const h = this.el.hitm; h.classList.remove('show'); h.classList.toggle('weak', !!weak);
    void h.offsetWidth; h.classList.add('show');
  }
  /** Repère à l'endroit touché (rouge si une cible est touchée) */
  tapMark(x, y, hit) {
    const d = this.tapPool[this.tapIdx]; this.tapIdx = (this.tapIdx + 1) % this.tapPool.length;
    d.className = 'tapmark' + (hit ? ' hit' : '');
    d.style.left = Math.round(x) + 'px'; d.style.top = Math.round(y) + 'px';
    void d.offsetWidth; d.classList.add('go');
    if (hit) this.hitmarker(false);
  }
  hurt() { const f = this.el.flash; f.classList.remove('hit'); void f.offsetWidth; f.classList.add('hit'); }
  combo(n, mult) {
    this.set('combo', n, () => {
      const vis = n >= 3;
      this.el.combo.classList.toggle('hidden', !vis);
      if (vis) {
        this.el.comboN.textContent = n; this.el.comboX.textContent = 'x' + mult;
        this.el.combo.classList.remove('pop'); void this.el.combo.offsetWidth; this.el.combo.classList.add('pop');
      }
    });
  }

  banner(main, sub = '', dur = 1.6, danger = false) {
    const b = this.el.banner;
    this.el.bMain.textContent = main; this.el.bSub.textContent = sub;
    b.classList.toggle('danger', danger);
    b.classList.remove('hide'); b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
    clearTimeout(this.bannerTimer);
    if (dur > 0) this.bannerTimer = setTimeout(() => { b.classList.remove('show'); b.classList.add('hide'); }, dur * 1000);
  }
  hideBanner() { clearTimeout(this.bannerTimer); const b = this.el.banner; b.classList.remove('show'); b.classList.add('hide'); }

  /** Texte flottant à une position écran (px) */
  floater(text, x, y, cls = '') {
    const f = this.floaterPool.find((p) => p.t <= performance.now()) || this.floaterPool[0];
    f.t = performance.now() + 1000;
    const d = f.d; d.textContent = text; d.className = 'floater ' + cls; d.style.display = 'block';
    // léger décalage pour éviter que les textes simultanés se superposent
    const busy = this.floaterPool.filter((p) => p.t > performance.now() && p !== f && Math.abs(p.x - x) < 120 && Math.abs(p.y - y) < 40).length;
    f.x = x; f.y = y;
    y -= busy * 26; x += (Math.random() - 0.5) * 24;
    d.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) translate(-50%, -50%)`;
    void d.offsetWidth; d.classList.add('go');
    clearTimeout(f.timer); f.timer = setTimeout(() => { d.style.display = 'none'; }, 1000);
  }

  boss(visible, name, ratio, parts) {
    this.el.boss.classList.toggle('hidden', !visible);
    if (!visible) { this.cache.bossParts = null; return; }
    this.set('bossName', name, (x) => { this.el.bossName.textContent = x; });
    this.el.bossFill.style.width = (ratio * 100).toFixed(1) + '%';
    const key = parts.map((p) => p.label + p.state).join('|');
    this.set('bossParts', key, () => {
      this.el.bossParts.innerHTML = '';
      for (const p of parts) { const s = document.createElement('span'); s.textContent = p.label; s.className = p.state; this.el.bossParts.appendChild(s); }
    });
  }

  /** Flèches indiquant les menaces hors écran */
  indicators(list) {
    for (let i = 0; i < this.indPool.length; i++) {
      const d = this.indPool[i], it = list[i];
      if (!it) { if (d.style.display !== 'none') d.style.display = 'none'; continue; }
      d.style.display = 'block';
      d.style.transform = `translate(${it.x.toFixed(0)}px, ${it.y.toFixed(0)}px) rotate(${it.a.toFixed(2)}rad)`;
    }
  }

  fps(v, show) {
    this.el.fps.classList.toggle('hidden', !show);
    if (show) this.set('fps', v, (x) => { this.el.fps.textContent = x; });
  }
}
