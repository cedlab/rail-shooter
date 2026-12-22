// Vérifie les 5 armes : sélection, tir, destruction d'un robot, captures (iPhone paysage).
import { chromium, webkit, devices } from 'playwright';
import { mkdirSync } from 'node:fs';
const BROWSER = process.env.BROWSER || 'chromium';
const OUT = process.env.SHOTS || 'test-results/' + BROWSER + '-weapons/';
mkdirSync(OUT, { recursive: true });
const type = BROWSER === 'webkit' ? webkit : chromium;
const browser = await type.launch(BROWSER === 'chromium' ? { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } : {});
const page = await (await browser.newContext({ ...devices['iPhone 13 landscape'] })).newPage();
const errors = []; page.on('pageerror', (e) => errors.push(e.message));
let failed = false; const fail = (m) => { console.error('❌ ' + m); failed = true; };
await page.goto(process.env.BASE_URL || 'http://localhost:8080/');
await page.waitForFunction(() => window.__RS && window.__RS.state === 'title', null, { timeout: 90000 });
await page.evaluate(() => { const a = window.__RS; a.onUserGesture(); a.playLevel(0); });
await page.waitForFunction(() => window.__RS.state === 'playing', null, { timeout: 60000 });
await page.evaluate(() => { window.__RS.game.debug.god = true; window.__RS.timeScale = 3; });
await page.waitForFunction(() => window.__RS.game.state === 'combat', null, { timeout: 120000 });
await page.evaluate(() => { window.__RS.timeScale = 1; });

const names = await page.evaluate(() => [...document.querySelectorAll('.wslot')].map((d) => d.textContent));
if (names.length === 5) console.log('✅ barre des armes : ' + names.join(' | ')); else fail('barre des armes : ' + names.length);

for (let i = 0; i < 5; i++) {
  // sélection par un toucher sur la case de l'arme (comme sur iPhone)
  await page.evaluate((i) => {
    const el = document.querySelector(`.wslot[data-w="${i}"]`); const r = el.getBoundingClientRect();
    const t = { identifier: 50 + i, target: el, clientX: r.left + 5, clientY: r.top + 5 };
    for (const type of ['touchstart', 'touchend']) { const ev = new Event(type, { bubbles: true, cancelable: true }); Object.defineProperty(ev, 'touches', { value: type === 'touchstart' ? [t] : [] }); Object.defineProperty(ev, 'changedTouches', { value: [t] }); el.dispatchEvent(ev); }
  }, i);
  await page.waitForFunction((i) => window.__RS.game.p.weapon === i && window.__RS.game.p.switchT <= 0, i, { timeout: 20000 });
  // attendre un ennemi actif, viser sa tête (ou son torse pour la roquette) et tirer
  await page.waitForFunction(() => window.__RS.game.entities.some((e) => e.alive && e.isEnemy && !e.isBoss && e.state === 'active'), null, { timeout: 60000 }).catch(() => {});
  const res = await page.evaluate(async (i) => {
    const app = window.__RS, g = app.game;
    const w = g.w; const shots0 = g.p.shots;
    const e = g.entities.find((x) => x.alive && x.isEnemy && !x.isBoss && x.state === 'active');
    if (!e) return { none: true, id: w.id };
    const t0 = performance.now();
    while (e.alive && performance.now() - t0 < 8000) {
      const head = e.meshes.find((m) => m.userData.part === 'weak');
      const pt = w.rocket || !head ? e.chestPos.clone() : head.getWorldPosition(head.position.clone());
      const c = g.camera.position, dx = pt.x - c.x, dy = pt.y - c.y, dz = pt.z - c.z;
      let dyaw = Math.atan2(-dx, -dz) - g.baseYaw; dyaw = Math.atan2(Math.sin(dyaw), Math.cos(dyaw));
      g.aimYaw = dyaw; g.aimPitch = Math.atan2(dy, Math.hypot(dx, dz)) - g.basePitch;
      app.input.touchFire = true;
      await new Promise((r) => setTimeout(r, 50));
    }
    app.input.touchFire = false;
    return { id: w.id, killed: !e.alive, kind: e.kind, shots: g.p.shots - shots0, ammo: g.p.ammo, mag: w.mag };
  }, i);
  if (res.none) { fail(`${res.id} : aucun ennemi à viser`); continue; }
  if (res.killed) console.log(`✅ ${res.id} : ${res.kind} détruit en ${res.shots} tir(s) (chargeur ${res.ammo}/${res.mag})`);
  else fail(`${res.id} : ennemi non détruit ` + JSON.stringify(res));
  await page.waitForTimeout(250);
  await page.screenshot({ path: `${OUT}arme-${i + 1}-${res.id}.png` });
  if (res.id === 'sniper') {
    await page.evaluate(() => { window.__RS.input.touchAds = true; });
    await page.waitForTimeout(800);
    const scoped = await page.evaluate(() => document.getElementById('scope').classList.contains('on') && window.__RS.game.camera.fov < 25);
    if (scoped) console.log('✅ sniper : lunette et zoom en visée'); else fail('sniper : pas de lunette');
    await page.screenshot({ path: `${OUT}arme-4-lunette.png` });
    await page.evaluate(() => { window.__RS.input.touchAds = false; });
    await page.waitForTimeout(400);
  }
}
// clavier PC : touches 1-5
await page.keyboard.press('Digit2'); await page.waitForTimeout(400);
const kb = await page.evaluate(() => window.__RS.game.p.weapon);
if (kb === 1) console.log('✅ touche 2 = sulfateuse'); else fail('touche 2 → arme ' + kb);
const all = [...errors, ...(await page.evaluate(() => window.__errors))];
if (all.length) fail('erreurs JS : ' + all.join('\n')); else console.log('✅ aucune erreur JavaScript');
await browser.close();
process.exitCode = failed ? 1 : 0;
