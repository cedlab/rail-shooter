// Fait jouer chaque niveau par un bot (émulation iPhone paysage) et vérifie qu'il se termine.
// Usage : LEVELS=0,1,2,3 BROWSER=chromium node tests/levels.mjs
import { chromium, webkit, devices } from 'playwright';
import { mkdirSync } from 'node:fs';

const BROWSER = process.env.BROWSER || 'chromium';
const BASE = process.env.BASE_URL || 'http://localhost:8080/';
const OUT = process.env.SHOTS || 'test-results/' + BROWSER + '-levels/';
const SPEED = Number(process.env.SPEED || 3);
mkdirSync(OUT, { recursive: true });
const type = BROWSER === 'webkit' ? webkit : chromium;
const browser = await type.launch(BROWSER === 'chromium' ? { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] } : {});
const page = await (await browser.newContext({ ...devices['iPhone 13 landscape'] })).newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
let failed = false;
const fail = (m) => { console.error('❌ ' + m); failed = true; };

await page.goto(BASE);
await page.waitForFunction(() => window.__RS && window.__RS.state === 'title', null, { timeout: 90000 });
const count = await page.evaluate(() => document.querySelectorAll('#level-list').length >= 0 && window.__RS && 0);
void count;
const list = (process.env.LEVELS || '0,1,2,3').split(',').map(Number);

for (const li of list) {
  const ok = await page.evaluate((i) => { const a = window.__RS; a.onUserGesture(); if (i >= a.constructor.length && false) return false; a.playLevel(i); return true; }, li);
  if (!ok) continue;
  await page.waitForFunction(() => window.__RS.state === 'playing', null, { timeout: 60000 });
  const name = await page.evaluate(() => window.__RS.game.level.name);
  console.log(`▶ niveau ${li + 1} : ${name}`);
  await page.evaluate((speed) => {
    const app = window.__RS; app.timeScale = speed;
    clearInterval(window.__bot);
    window.__bot = setInterval(() => {
      const g = app.game; if (app.state !== 'playing' || !g.p) return;
      const c = g.entities.filter((e) => e.alive && !e.removed && e.isEnemy && !e.isHostage && (e.isMissile || (e.isBoss && e.state === 'fight') || e.state === 'active'));
      if (!c.length) { app.input.touchFire = false; return; }
      c.sort((a, b) => (b.isMissile ? 9 : (b.attackT || 0) / (b.attackDur || 1)) - (a.isMissile ? 9 : (a.attackT || 0) / (a.attackDur || 1)));
      // si la cible prioritaire est masquée depuis longtemps, essayer les suivantes
      const e = c[(window.__botSkip || 0) % c.length];
      let p = e.aimPoint;
      const head = e.meshes && !e.isBoss && e.meshes.find((m) => m.userData.part === 'weak');
      if (head) p = head.getWorldPosition(head.position.clone());
      const cp = g.camera.position, dx = p.x - cp.x, dy = p.y - cp.y, dz = p.z - cp.z;
      let dyaw = Math.atan2(-dx, -dz) - g.baseYaw; dyaw = Math.atan2(Math.sin(dyaw), Math.cos(dyaw));
      g.aimYaw = dyaw; g.aimPitch = Math.atan2(dy, Math.hypot(dx, dz)) - g.basePitch;
      app.input.touchFire = true;
    }, 40);
  }, SPEED);
  const seen = new Set(); const t0 = Date.now(); let last = ''; let stuck = 0, lastScore = -1;
  while (Date.now() - t0 < 900000) {
    const s = await page.evaluate(() => { const a = window.__RS, g = a.game; return { app: a.state, game: g.state, zone: g.zoneIdx, lives: g.p.lives, score: g.p.score,
      alive: g.entities.filter((e) => e.alive && e.isEnemy && !e.isHostage).map((e) => `${e.kind}@${e.group.position.toArray().map((v) => v.toFixed(1)).join(',')}:${e.state}`) }; });
    const key = s.game + ':' + s.zone;
    if (key !== last) { console.log(`   … ${((Date.now() - t0) / 1000).toFixed(0)}s ${key} vies=${s.lives} score=${s.score}`); last = key; }
    if (s.game === 'combat' && !seen.has(s.zone)) { seen.add(s.zone); await page.waitForTimeout(1500); await page.screenshot({ path: `${OUT}L${li + 1}-zone${s.zone + 1}.png` }); }
    if (s.app === 'continue') { await page.evaluate(() => window.__RS.doContinue()); }
    if (s.app === 'results') break;
    // détection d'un ennemi inaccessible : score figé pendant longtemps en combat
    // le score ne bouge plus (même si le bot meurt et continue) : un ennemi est probablement inaccessible
    if (s.game === 'combat' || s.game === 'dead') { if (s.score === lastScore) stuck++; else stuck = 0; lastScore = s.score; } else stuck = 0;
    if (stuck === 40) { console.log('   ⚠ bloqué ? ennemis vivants :', s.alive.join(' | ')); await page.evaluate(() => { window.__botSkip = (window.__botSkip || 0) + 1; }); }
    if (stuck > 120) { fail(`niveau ${li + 1} bloqué en zone ${s.zone + 1} : ${s.alive.join(' | ')}`); break; }
    await page.waitForTimeout(500);
  }
  await page.evaluate(() => { clearInterval(window.__bot); window.__botSkip = 0; });
  const r = await page.evaluate(() => window.__RS.lastResult);
  if (r && r.victory) console.log(`✅ niveau ${li + 1} terminé : ${r.total} pts, précision ${r.acc}%, continues ${r.continues}, temps ${r.time.toFixed(0)}s`);
  else fail(`niveau ${li + 1} non terminé`);
  await page.screenshot({ path: `${OUT}L${li + 1}-results.png` });
  await page.evaluate(() => { const a = window.__RS; a.nameEntry && a.nameEntry.destroy(); a.nameEntry = null; a.quit(); });
}
const all = [...errors, ...(await page.evaluate(() => window.__errors))].filter((e) => !/GPU stall|GL Driver/.test(e));
if (all.length) fail('erreurs JS :\n' + all.join('\n')); else console.log('✅ aucune erreur JavaScript');
await browser.close();
process.exitCode = failed ? 1 : 0;
