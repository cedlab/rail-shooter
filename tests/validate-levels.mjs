// Vérifie les fichiers de niveaux sans navigateur :
//  - chaque ennemi (position finale) et chaque bonus est atteignable dans le cône de visée de sa zone
//  - le boss est dans le cône
// Usage : node tests/validate-levels.mjs
import { LEVELS } from '../public/js/levels/index.js';

const DEG = 180 / Math.PI;
let errors = 0, checked = 0;
const ang = (from, to) => {
  const dx = to[0] - from[0], dy = to[1] - from[1], dz = to[2] - from[2];
  return { yaw: Math.atan2(-dx, -dz) * DEG, pitch: Math.atan2(dy, Math.hypot(dx, dz)) * DEG };
};
const wrap = (a) => ((a + 540) % 360) - 180;

for (const L of LEVELS) {
  if (!L.id || !L.name || !Array.isArray(L.zones) || !Array.isArray(L.scenery)) { console.error(`❌ ${L.id}: champs manquants`); errors++; continue; }
  L.zones.forEach((z, zi) => {
    const base = ang(z.pos, z.look);
    const [cy, cp] = z.cone || [40, 25];
    const check = (what, p, hRange = [0.9, 1.9]) => {
      checked++;
      // on accepte si au moins une partie (torse ou tête) est dans le cône, avec 3° de marge
      const ok = hRange.some((h) => {
        const a = ang(z.pos, [p[0], p[1] + h, p[2]]);
        return Math.abs(wrap(a.yaw - base.yaw)) <= cy - 3 && Math.abs(a.pitch - base.pitch) <= cp - 3;
      });
      if (!ok) {
        const a = ang(z.pos, [p[0], p[1] + 1.3, p[2]]);
        console.error(`❌ ${L.id} zone ${zi + 1} (${z.name}) : ${what} hors du cône — lacet ${wrap(a.yaw - base.yaw).toFixed(0)}° / ±${cy}, tangage ${(a.pitch - base.pitch).toFixed(0)}° / ±${cp}`);
        errors++;
      }
    };
    for (const it of z.items || []) check(`bonus ${it.type} @${it.pos}`, it.pos, [0.2, 0.6]);
    (z.waves || []).forEach((w, wi) => w.spawns.forEach((s) => {
      if (s.type === 'hostage') return;
      check(`vague ${wi + 1} ${s.type} @${s.pos}`, s.pos, s.type === 'drone' ? [0] : [1.2, 1.9]);
    }));
    if (z.boss) {
      const r = z.boss.range || 0;
      for (const dx of [-r, 0, r]) check(`boss (x ${dx >= 0 ? '+' : ''}${dx})`, [z.boss.pos[0] + dx, z.boss.pos[1], z.boss.pos[2]], [-1, 0, 1]);
    }
  });
}
console.log(errors ? `\n${errors} problème(s) sur ${checked} vérifications` : `✅ ${LEVELS.length} niveaux valides (${checked} vérifications)`);
process.exitCode = errors ? 1 : 0;
