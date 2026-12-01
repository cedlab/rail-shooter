// Génère les icônes PWA (PNG) en dessinant sur un canvas dans Chromium
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';

const draw = (size, pad) => `
const c = document.createElement('canvas'); c.width = c.height = ${size}; document.body.appendChild(c);
const g = c.getContext('2d'); const S = ${size}; const P = ${pad};
const bg = g.createRadialGradient(S/2, S*0.45, 0, S/2, S/2, S*0.75);
bg.addColorStop(0, '#3a1460'); bg.addColorStop(0.6, '#12062a'); bg.addColorStop(1, '#05030f');
g.fillStyle = bg; g.fillRect(0, 0, S, S);
// grille rétro
g.strokeStyle = 'rgba(255,43,214,0.35)'; g.lineWidth = S/256;
for (let i = 0; i <= 12; i++) { const y = S*0.72 + i*i*S*0.004; g.beginPath(); g.moveTo(0, y); g.lineTo(S, y); g.stroke(); }
for (let i = -8; i <= 8; i++) { g.beginPath(); g.moveTo(S/2 + i*S*0.02, S*0.72); g.lineTo(S/2 + i*S*0.16, S); g.stroke(); }
const k = (S - 2*P) / S; g.translate(S/2, S/2); g.scale(k, k); g.translate(-S/2, -S/2);
// tête de robot
const hx = S*0.22, hy = S*0.2, hw = S*0.56, hh = S*0.5;
const metal = g.createLinearGradient(0, hy, 0, hy + hh);
metal.addColorStop(0, '#f0f4ff'); metal.addColorStop(0.45, '#8a98c0'); metal.addColorStop(0.5, '#3a4670'); metal.addColorStop(1, '#c8d4f0');
g.fillStyle = metal; g.strokeStyle = '#05030f'; g.lineWidth = S*0.02;
g.beginPath(); g.roundRect(hx, hy, hw, hh, S*0.06); g.fill(); g.stroke();
// visière
g.shadowColor = '#ff2030'; g.shadowBlur = S*0.06;
g.fillStyle = '#ff2a3a'; g.beginPath(); g.roundRect(hx + hw*0.1, hy + hh*0.32, hw*0.8, hh*0.2, S*0.03); g.fill();
g.shadowBlur = 0; g.fillStyle = '#fff'; g.fillRect(hx + hw*0.18, hy + hh*0.36, hw*0.14, hh*0.06);
// bouche / grille
g.fillStyle = '#20263a'; for (let i = 0; i < 5; i++) g.fillRect(hx + hw*0.25 + i*hw*0.11, hy + hh*0.68, hw*0.06, hh*0.18);
// antenne
g.fillStyle = '#ffe23a'; g.beginPath(); g.arc(S*0.5, hy - S*0.07, S*0.04, 0, 7); g.fill();
g.fillStyle = '#8a98c0'; g.fillRect(S*0.49, hy - S*0.05, S*0.02, S*0.05);
// réticule
g.strokeStyle = '#29f0ff'; g.lineWidth = S*0.025; g.shadowColor = '#29f0ff'; g.shadowBlur = S*0.03;
g.beginPath(); g.arc(S*0.5, S*0.48, S*0.36, 0, Math.PI*2); g.stroke();
for (const [dx, dy] of [[0,-1],[0,1],[-1,0],[1,0]]) { g.beginPath(); g.moveTo(S*0.5 + dx*S*0.3, S*0.48 + dy*S*0.3); g.lineTo(S*0.5 + dx*S*0.44, S*0.48 + dy*S*0.44); g.stroke(); }
`;

const browser = await chromium.launch();
const page = await browser.newPage();
const out = new URL('../public/icons/', import.meta.url).pathname;
for (const [name, size, pad] of [['icon-512.png', 512, 0], ['icon-192.png', 192, 0], ['apple-touch-icon.png', 180, 0], ['icon-maskable-512.png', 512, 70]]) {
  await page.setContent('<body style="margin:0;background:#000"></body>');
  await page.evaluate(draw(size, pad));
  const data = await page.evaluate(() => document.querySelector('canvas').toDataURL('image/png'));
  writeFileSync(out + name, Buffer.from(data.split(',')[1], 'base64'));
  console.log('écrit', name);
}
await browser.close();
