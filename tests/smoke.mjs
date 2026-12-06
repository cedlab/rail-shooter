// Test de bout en bout : émulation iPhone (paysage), multitouch, partie complète jouée par un bot.
// Usage : BROWSER=chromium|webkit BASE_URL=http://localhost:8080/ node tests/smoke.mjs
import { chromium, webkit, devices } from 'playwright';
import { mkdirSync } from 'node:fs';

const BROWSER = process.env.BROWSER || 'chromium';
const BASE = process.env.BASE_URL || 'http://localhost:8080/';
const OUT = process.env.SHOTS || 'test-results/' + BROWSER + '/';
const SPEED = Number(process.env.SPEED || 2);
mkdirSync(OUT, { recursive: true });

const fail = (msg) => { console.error('❌ ' + msg); process.exitCode = 1; };
const ok = (msg) => console.log('✅ ' + msg);

const type = BROWSER === 'webkit' ? webkit : chromium;
const launchArgs = BROWSER === 'chromium' ? { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] } : {};
const browser = await type.launch(launchArgs);
const device = devices['iPhone 13 landscape'] || devices['iPhone 12 landscape'];
const ctx = await browser.newContext({ ...device });
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));

const R = (fn, arg) => page.evaluate(fn, arg);
const st = () => R(() => { const a = window.__RS, g = a.game; return { app: a.state, game: g.state, zone: g.zoneIdx, lives: g.p && g.p.lives, score: g.p && g.p.score, fps: a.fps }; });

try {
  await page.goto(BASE, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__RS && window.__RS.state === 'title', null, { timeout: 90000 });
  ok('chargement + écran titre');
  await page.screenshot({ path: OUT + '01-title.png' });

  // ---- portrait : message « Tourne ton téléphone »
  await page.setViewportSize({ width: device.viewport.height, height: device.viewport.width });
  await page.waitForTimeout(300);
  const rot = await R(() => getComputedStyle(document.getElementById('rotate')).display);
  if (rot === 'flex') ok('message de rotation en portrait'); else fail('message portrait absent (' + rot + ')');
  await page.screenshot({ path: OUT + '02-portrait.png' });
  await page.setViewportSize(device.viewport);
  await page.waitForTimeout(300);

  // ---- insérer une pièce, menu, jouer
  await page.tap('#screen-title');
  await page.waitForFunction(() => window.__RS.state === 'menu', null, { timeout: 15000 });
  ok('INSERT COIN → menu');
  await page.screenshot({ path: OUT + '03-menu.png' });
  await page.tap('[data-act=play]');
  // écran de choix de la mission
  await page.waitForFunction(() => !document.getElementById('screen-levels').classList.contains('hidden'), null, { timeout: 15000 });
  const nCards = await R(() => document.querySelectorAll('.level-card').length);
  if (nCards >= 4) ok(`choix de la mission : ${nCards} niveaux proposés`); else fail('choix de la mission : ' + nCards + ' cartes');
  await page.screenshot({ path: OUT + '03b-levels.png' });
  await page.tap('.level-card[data-level="0"]');
  await page.waitForFunction(() => window.__RS.state === 'playing', null, { timeout: 15000 });
  const touchVisible = await R(() => !document.getElementById('touch-controls').classList.contains('hidden'));
  if (touchVisible) ok('commandes tactiles visibles'); else fail('commandes tactiles masquées');

  // attendre le premier combat (temps de jeu accéléré : les runners CI rendent WebGL en logiciel)
  await R((sp) => { window.__RS.timeScale = sp; }, SPEED);
  await page.waitForFunction(() => window.__RS.game.state === 'combat', null, { timeout: 180000 });
  await R(() => { window.__RS.timeScale = 1; });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: OUT + '04-combat1.png' });

  // ---- multitouch : un doigt sur FEU (maintenu) + un doigt qui glisse à droite pour viser
  const mt = await R(async () => {
    const g = window.__RS.game;
    const fire = document.getElementById('tb-fire').getBoundingClientRect();
    const fx = fire.left + fire.width / 2, fy = fire.top + fire.height / 2;
    // événements tactiles synthétiques (WebKit interdit « new Touch() » hors appareil réel)
    const mk = (id, x, y, target) => ({ identifier: id, target, clientX: x, clientY: y, pageX: x, pageY: y });
    const fireEl = document.getElementById('tb-fire'), canvas = document.getElementById('view');
    const send = (type, touches, changed, target) => {
      const ev = new Event(type, { bubbles: true, cancelable: true });
      Object.defineProperty(ev, 'touches', { value: touches }); Object.defineProperty(ev, 'changedTouches', { value: changed });
      target.dispatchEvent(ev);
    };
    const yaw0 = g.aimYaw, shots0 = g.p.shots;
    const t1 = mk(1, fx, fy, fireEl);
    send('touchstart', [t1], [t1], fireEl);
    let t2 = mk(2, innerWidth * 0.6, innerHeight * 0.12, canvas);
    send('touchstart', [t1, t2], [t2], canvas);
    for (let i = 1; i <= 8; i++) {
      await new Promise((r) => setTimeout(r, 40));
      t2 = mk(2, innerWidth * 0.6 + i * 6, innerHeight * 0.12, canvas);
      send('touchmove', [t1, t2], [t2], canvas);
    }
    await new Promise((r) => setTimeout(r, 700));
    const firing = window.__RS.input.touchFire;
    send('touchend', [t1], [t2], canvas);
    send('touchend', [], [t1], fireEl);
    await new Promise((r) => setTimeout(r, 100));
    return { dYaw: g.aimYaw - yaw0, shots: g.p.shots - shots0, firing, after: window.__RS.input.touchFire };
  });
  if (mt.shots > 0 && Math.abs(mt.dYaw) > 0.01 && !mt.after) ok(`multitouch viser+tirer (tirs=${mt.shots}, Δlacet=${mt.dYaw.toFixed(3)})`);
  else fail('multitouch : ' + JSON.stringify(mt));

  // ---- toucher pour tirer : un tapotement sur un robot le détruit (tir à l'endroit touché)
  await page.waitForFunction(() => window.__RS.game.entities.some((e) => e.alive && e.isEnemy && e.state === 'active'), null, { timeout: 60000 });
  const tap = await R(async () => {
    const g = window.__RS.game;
    g.aimYaw = 0; g.aimPitch = 0; g.p.ammo = 12;
    const e = g.entities.find((x) => x.alive && x.isEnemy && x.state === 'active');
    const head = e.meshes.find((m) => m.userData.part === 'weak');
    await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 50)));
    const sp = g.toScreen(head.getWorldPosition(head.position.clone()));
    const canvas = document.getElementById('view');
    const t = { identifier: 21, target: canvas, clientX: sp.x + 12, clientY: sp.y + 10 }; // un peu à côté : l'aide aimante
    const send = (type, touches) => { const ev = new Event(type, { bubbles: true, cancelable: true }); Object.defineProperty(ev, 'touches', { value: touches }); Object.defineProperty(ev, 'changedTouches', { value: [t] }); canvas.dispatchEvent(ev); };
    send('touchstart', [t]);
    await new Promise((r) => setTimeout(r, 60));
    send('touchend', []);
    for (let i = 0; i < 40 && e.alive; i++) await new Promise((r) => setTimeout(r, 50));
    return { killed: !e.alive, shots: 12 - g.p.ammo };
  });
  if (tap.killed) ok(`toucher pour tirer : robot détruit en ${tap.shots} tir(s)`); else fail('toucher pour tirer : ' + JSON.stringify(tap));

  // ---- bouton FEU gauche présent
  const left = await R(() => { const r = document.getElementById('tb-fire2').getBoundingClientRect(); return r.width > 0 && r.left < innerWidth / 2; });
  if (left) ok('bouton FEU gauche visible'); else fail('bouton FEU gauche absent');

  // ---- couvert (pouce gauche)
  const cov = await R(async () => {
    const el = document.getElementById('tb-cover'); const r = el.getBoundingClientRect();
    const t = { identifier: 9, target: el, clientX: r.left + 20, clientY: r.top + 20 };
    const send = (type, touches) => { const ev = new Event(type, { bubbles: true, cancelable: true }); Object.defineProperty(ev, 'touches', { value: touches }); Object.defineProperty(ev, 'changedTouches', { value: [t] }); el.dispatchEvent(ev); };
    send('touchstart', [t]);
    await new Promise((r2) => setTimeout(r2, 1000));
    const covered = window.__RS.game.covered;
    send('touchend', []);
    await new Promise((r2) => setTimeout(r2, 1000));
    return { covered, after: window.__RS.game.covered };
  });
  if (cov.covered && !cov.after) ok('couvert maintenu / relâché'); else fail('couvert : ' + JSON.stringify(cov));

  // ---- pause / reprise
  await page.tap('#btn-pause');
  await page.waitForFunction(() => window.__RS.state === 'paused', null, { timeout: 15000 });
  await page.screenshot({ path: OUT + '05-pause.png' });
  await page.tap('[data-act=resume]');
  await page.waitForFunction(() => window.__RS.state === 'playing', null, { timeout: 15000 });
  ok('pause / reprise');

  // ---- bot : vise et tire automatiquement jusqu'à la fin du niveau
  await R((speed) => {
    const app = window.__RS; app.timeScale = speed;
    const THREE_V = (x, y, z) => ({ x, y, z });
    window.__bot = setInterval(() => {
      const g = app.game; if (app.state !== 'playing' || !g.p) return;
      const cands = g.entities.filter((e) => e.alive && !e.removed && e.isEnemy && !e.isHostage &&
        (e.isMissile || (e.isBoss && e.state === 'fight') || e.state === 'active'));
      if (!cands.length) { app.input.touchFire = false; return; }
      cands.sort((a, b) => (b.isMissile ? 9 : (b.attackT || 0) / (b.attackDur || 1)) - (a.isMissile ? 9 : (a.attackT || 0) / (a.attackDur || 1)));
      const e = cands[0];
      let p = e.aimPoint;
      const head = e.meshes && !e.isBoss && e.meshes.find((m) => m.userData.part === 'weak');
      if (head) { p = head.getWorldPosition(head.position.clone()); }
      const c = g.camera.position;
      const dx = p.x - c.x, dy = p.y - c.y, dz = p.z - c.z;
      const yaw = Math.atan2(-dx, -dz), pitch = Math.atan2(dy, Math.hypot(dx, dz));
      let dyaw = yaw - g.baseYaw; dyaw = Math.atan2(Math.sin(dyaw), Math.cos(dyaw));
      g.aimYaw = dyaw; g.aimPitch = pitch - g.basePitch;
      app.input.touchFire = true;
      void THREE_V;
    }, 40);
  }, SPEED);

  const seen = new Set(); const t0 = Date.now(); let last = '';
  while (Date.now() - t0 < 1200000) {
    const s = await st();
    const key = s.game + ':' + s.zone;
    if (key !== last) { console.log(`   … ${((Date.now() - t0) / 1000).toFixed(0)}s  ${key}  vies=${s.lives} score=${s.score} fps=${s.fps}`); last = key; }
    if (s.game === 'combat' && !seen.has(s.zone)) {
      seen.add(s.zone);
      await page.waitForTimeout(1800);
      await page.screenshot({ path: OUT + `10-zone${s.zone + 1}.png` });
    }
    if (s.app === 'continue') {
      ok('écran CONTINUER ? atteint — on continue');
      await page.screenshot({ path: OUT + '20-continue.png' });
      await page.tap('#screen-continue');
      await page.waitForTimeout(500);
    }
    if (s.app === 'results') break;
    await page.waitForTimeout(500);
  }
  await R(() => clearInterval(window.__bot));
  const fin = await st();
  const res = await R(() => window.__RS.lastResult);
  if (fin.app === 'results' && res && res.victory) ok(`niveau terminé : ${JSON.stringify(res)}`);
  else fail('niveau non terminé : ' + JSON.stringify(fin));
  if (seen.size >= 7) ok(`${seen.size} zones de combat traversées (boss inclus)`); else fail('zones vues : ' + [...seen]);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: OUT + '30-results.png' });

  // ---- saisie des initiales + tableau des scores
  const entry = await R(() => !document.getElementById('name-entry').classList.contains('hidden'));
  if (entry) {
    await page.tap('.ne-slot:nth-child(1) button');
    await page.tap('[data-act=save-name]');
    await page.waitForTimeout(400);
    const saved = await R(() => JSON.parse(localStorage.getItem('robostrike.scores.v1') || '[]').length);
    if (saved > 0) ok('meilleur score enregistré'); else fail('score non enregistré');
    await page.screenshot({ path: OUT + '31-scores.png' });
  }

  // ---- zoom bloqué : la balise viewport interdit le zoom
  const vp = await R(() => document.querySelector('meta[name=viewport]').content);
  if (/user-scalable=no/.test(vp) && /viewport-fit=cover/.test(vp)) ok('viewport : zoom bloqué + viewport-fit=cover'); else fail('viewport ' + vp);
} catch (e) {
  fail(e.stack || String(e));
  await page.screenshot({ path: OUT + '99-error.png' }).catch(() => {});
}

// ---- PC : clavier (couvert, recharger, grenade, pause)
try {
  const dctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const dp = await dctx.newPage();
  dp.on('pageerror', (e) => errors.push('pageerror(pc): ' + e.message));
  await dp.goto(BASE); await dp.waitForFunction(() => window.__RS && window.__RS.state === 'title');
  await dp.click('#screen-title'); await dp.waitForFunction(() => window.__RS.state === 'menu');
  await dp.click('[data-act=play]'); await dp.click('.level-card[data-level="0"]'); await dp.waitForFunction(() => window.__RS.state === 'playing');
  const touchHidden = await dp.evaluate(() => document.getElementById('touch-controls').classList.contains('hidden'));
  if (touchHidden) ok('PC : pas de boutons tactiles'); else fail('PC : boutons tactiles affichés');
  await dp.evaluate(() => { window.__RS.timeScale = 3; });
  await dp.waitForFunction(() => window.__RS.game.state === 'combat', null, { timeout: 180000 });
  await dp.evaluate(() => { window.__RS.timeScale = 1; window.__RS.game.p.ammo = 5; });
  await dp.keyboard.down('Space');
  await dp.waitForFunction(() => window.__RS.game.covered && window.__RS.game.p.reloadT >= 0, null, { timeout: 20000 }).catch(() => {});
  const c1 = await dp.evaluate(() => ({ cov: window.__RS.game.covered, rel: window.__RS.game.p.reloadT >= 0 }));
  await dp.keyboard.up('Space');
  await dp.waitForFunction(() => window.__RS.game.p.reloadT < 0 && !window.__RS.game.covered, null, { timeout: 20000 }).catch(() => {});
  if (c1.cov && c1.rel) ok('PC : Espace = couvert + rechargement auto'); else fail('PC couvert ' + JSON.stringify(c1));
  await dp.evaluate(() => { window.__RS.game.p.ammo = 3; });
  await dp.keyboard.press('KeyR');
  await dp.waitForFunction(() => window.__RS.game.p.ammo === 12, null, { timeout: 20000 }).catch(() => {});
  const am = await dp.evaluate(() => window.__RS.game.p.ammo);
  if (am === 12) ok('PC : R = recharger'); else fail('PC recharge ' + am);
  await dp.keyboard.press('KeyG');
  await dp.waitForFunction(() => window.__RS.game.p.grenades === 2, null, { timeout: 20000 }).catch(() => {});
  const gr = await dp.evaluate(() => window.__RS.game.p.grenades);
  if (gr === 2) ok('PC : G = grenade'); else fail('PC grenade ' + gr);
  await dp.keyboard.press('Escape');
  await dp.waitForFunction(() => window.__RS.state === 'paused', null, { timeout: 20000 }).catch(() => {});
  const ps = await dp.evaluate(() => window.__RS.state);
  if (ps === 'paused') ok('PC : Échap = pause'); else fail('PC pause ' + ps);
  const info = await dp.evaluate(() => { const i = window.__RS.renderer.info.render; return { calls: i.calls, tris: i.triangles }; });
  console.log('   rendu : ' + JSON.stringify(info));
  await dp.screenshot({ path: OUT + '40-pc-pause.png' });
  await dctx.close();
} catch (e) { fail('PC : ' + (e.stack || e)); }

const appErrors = await page.evaluate(() => window.__errors || []).catch(() => []);
const all = [...errors, ...appErrors].filter((e) => !/GPU stall|GL Driver/.test(e));
if (all.length) fail('erreurs JS :\n' + all.join('\n')); else ok('aucune erreur JavaScript');
await browser.close();
