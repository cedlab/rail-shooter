// Textures procédurales générées sur <canvas> (aucun fichier externe)
import * as THREE from 'three';
import { mulberry32 } from './util.js';

const cache = new Map();

function canvas(w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}
function toTex(c, repeat = true) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  t.anisotropy = 4;
  return t;
}
function noise(ctx, w, h, amount, rnd, dark = true) {
  const img = ctx.getImageData(0, 0, w, h); const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (rnd() - 0.5) * amount;
    d[i] += n; d[i + 1] += n; d[i + 2] += n;
  }
  ctx.putImageData(img, 0, 0);
}
function memo(key, fn) { if (!cache.has(key)) cache.set(key, fn()); return cache.get(key); }

export const textures = {
  concrete: () => memo('concrete', () => {
    const [c, g] = canvas(256, 256); const r = mulberry32(3);
    g.fillStyle = '#7a7d84'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(${r() < .5 ? '40,40,50' : '160,160,170'},${r() * .12})`; g.beginPath(); g.arc(r() * 256, r() * 256, r() * 30 + 5, 0, 7); g.fill(); }
    noise(g, 256, 256, 26, r);
    g.strokeStyle = 'rgba(30,30,35,.6)'; g.lineWidth = 3; g.strokeRect(0, 0, 256, 256);
    g.fillStyle = 'rgba(255,210,0,.0)';
    return toTex(c);
  }),
  asphalt: () => memo('asphalt', () => {
    const [c, g] = canvas(256, 256); const r = mulberry32(9);
    g.fillStyle = '#34343a'; g.fillRect(0, 0, 256, 256);
    noise(g, 256, 256, 40, r);
    for (let i = 0; i < 6; i++) { g.strokeStyle = 'rgba(15,15,18,.6)'; g.lineWidth = 1.5; g.beginPath(); let x = r() * 256, y = r() * 256; g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (r() - .5) * 50; y += (r() - .5) * 50; g.lineTo(x, y); } g.stroke(); }
    return toTex(c);
  }),
  metalWall: () => memo('metalWall', () => {
    const [c, g] = canvas(256, 256); const r = mulberry32(5);
    g.fillStyle = '#5d6b80'; g.fillRect(0, 0, 256, 256);
    for (let x = 0; x < 256; x += 16) {
      const gr = g.createLinearGradient(x, 0, x + 16, 0);
      gr.addColorStop(0, 'rgba(255,255,255,.18)'); gr.addColorStop(.5, 'rgba(0,0,0,.05)'); gr.addColorStop(1, 'rgba(0,0,0,.28)');
      g.fillStyle = gr; g.fillRect(x, 0, 16, 256);
    }
    g.fillStyle = 'rgba(20,20,30,.5)'; g.fillRect(0, 126, 256, 4);
    for (let i = 0; i < 14; i++) { g.fillStyle = `rgba(120,60,20,${r() * .25})`; g.fillRect(r() * 256, r() * 256, r() * 8 + 2, r() * 60 + 10); }
    noise(g, 256, 256, 14, r);
    return toTex(c);
  }),
  brick: () => memo('brick', () => {
    const [c, g] = canvas(256, 256); const r = mulberry32(7);
    g.fillStyle = '#3a2a26'; g.fillRect(0, 0, 256, 256);
    const bh = 16, bw = 42;
    for (let y = 0, row = 0; y < 256; y += bh, row++) {
      for (let x = -bw; x < 256 + bw; x += bw) {
        const ox = row % 2 ? bw / 2 : 0;
        const v = 90 + r() * 50;
        g.fillStyle = `rgb(${v + 30},${v * .45},${v * .35})`;
        g.fillRect(x + ox + 2, y + 2, bw - 4, bh - 4);
      }
    }
    noise(g, 256, 256, 22, r);
    return toTex(c);
  }),
  crate: () => memo('crate', () => {
    const [c, g] = canvas(128, 128); const r = mulberry32(11);
    g.fillStyle = '#a8742f'; g.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 128; y += 16) { g.fillStyle = `rgba(0,0,0,${.08 + r() * .1})`; g.fillRect(0, y, 128, 1.5); }
    g.strokeStyle = '#6b4518'; g.lineWidth = 12; g.strokeRect(6, 6, 116, 116);
    g.lineWidth = 10; g.beginPath(); g.moveTo(10, 10); g.lineTo(118, 118); g.moveTo(118, 10); g.lineTo(10, 118); g.stroke();
    g.strokeStyle = '#c99a50'; g.lineWidth = 2; g.strokeRect(1, 1, 126, 126);
    noise(g, 128, 128, 18, r);
    const t = toTex(c, false); return t;
  }),
  metalCrate: () => memo('metalCrate', () => {
    const [c, g] = canvas(128, 128); const r = mulberry32(13);
    g.fillStyle = '#4a6f8a'; g.fillRect(0, 0, 128, 128);
    g.fillStyle = '#2b4458'; g.fillRect(0, 0, 128, 10); g.fillRect(0, 118, 128, 10); g.fillRect(0, 0, 10, 128); g.fillRect(118, 0, 10, 128);
    for (let x = 22; x < 110; x += 14) { g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x, 16, 6, 96); g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(x + 6, 16, 2, 96); }
    g.fillStyle = '#ffd000'; g.font = 'bold 22px sans-serif'; g.textAlign = 'center'; g.fillText('RC-07', 64, 72);
    noise(g, 128, 128, 14, r);
    return toTex(c, false);
  }),
  hazard: () => memo('hazard', () => {
    const [c, g] = canvas(64, 64);
    g.fillStyle = '#ffcc00'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#111';
    for (let i = -64; i < 128; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 16, 0); g.lineTo(i + 16 - 64, 64); g.lineTo(i - 64, 64); g.closePath(); g.fill(); }
    return toTex(c);
  }),
  roof: () => memo('roof', () => {
    const [c, g] = canvas(256, 256); const r = mulberry32(17);
    g.fillStyle = '#4a4650'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2500; i++) { const v = 40 + r() * 70; g.fillStyle = `rgb(${v},${v - 4},${v + 6})`; g.fillRect(r() * 256, r() * 256, 2, 2); }
    g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = 2; g.strokeRect(0, 0, 256, 256);
    return toTex(c);
  }),
  windows: (seed = 1, lit = 0.35) => memo('windows' + seed + lit, () => {
    const [c, g] = canvas(128, 256); const r = mulberry32(seed * 101);
    g.fillStyle = '#0b0d1a'; g.fillRect(0, 0, 128, 256);
    const cols = 4, rows = 8;
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const on = r() < lit;
      const pal = ['#ffd27a', '#ffe9b0', '#9fe8ff', '#ff9ad8'];
      g.fillStyle = on ? pal[Math.floor(r() * pal.length)] : `rgb(${20 + r() * 20},${24 + r() * 20},${40 + r() * 30})`;
      g.fillRect(x * 32 + 6, y * 32 + 8, 20, 18);
    }
    return toTex(c);
  }),
  grate: () => memo('grate', () => {
    const [c, g] = canvas(64, 64);
    g.fillStyle = '#2a2d33'; g.fillRect(0, 0, 64, 64);
    g.strokeStyle = '#7d8590'; g.lineWidth = 3;
    for (let i = 0; i <= 64; i += 8) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 64); g.stroke(); }
    g.lineWidth = 2; for (let i = 0; i <= 64; i += 16) { g.beginPath(); g.moveTo(0, i); g.lineTo(64, i); g.stroke(); }
    return toTex(c);
  }),
  glow: () => memo('glow', () => {
    const [c, g] = canvas(64, 64);
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.25, 'rgba(255,255,255,.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    return toTex(c, false);
  }),
  flash: () => memo('flash', () => {
    const [c, g] = canvas(64, 64);
    g.translate(32, 32);
    for (let i = 0; i < 8; i++) {
      g.rotate(Math.PI / 4);
      const gr = g.createLinearGradient(0, 0, 30, 0);
      gr.addColorStop(0, 'rgba(255,255,220,1)'); gr.addColorStop(1, 'rgba(255,160,0,0)');
      g.fillStyle = gr; g.beginPath(); g.moveTo(0, -4 - (i % 2) * 2); g.lineTo(i % 2 ? 22 : 31, 0); g.lineTo(0, 4 + (i % 2) * 2); g.fill();
    }
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, 14);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,200,60,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 14, 0, 7); g.fill();
    return toTex(c, false);
  }),
  hole: () => memo('hole', () => {
    const [c, g] = canvas(32, 32);
    const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(.35, 'rgba(10,10,10,.9)'); gr.addColorStop(.5, 'rgba(60,50,40,.5)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
    return toTex(c, false);
  }),
  /** Dégradé du ciel : stops = [[position 0..1 (0 = zénith), couleur], ...] */
  sky: (stops) => memo('sky' + JSON.stringify(stops || ''), () => {
    const [c, g] = canvas(8, 256);
    const gr = g.createLinearGradient(0, 0, 0, 256);
    const def = [[0, '#05021a'], [.45, '#1a0b3d'], [.62, '#5a1a6a'], [.72, '#c2407a'], [.8, '#1a0a2a'], [1, '#05030c']];
    for (const [p, col] of (stops || def)) gr.addColorStop(p, col);
    g.fillStyle = gr; g.fillRect(0, 0, 8, 256);
    const t = toTex(c, false); return t;
  }),
};

/** Texte néon (enseignes) */
export function signTexture(text, color = '#ff2bd6', bg = 'rgba(10,0,20,0.9)', w = 512, h = 128) {
  return memo('sign:' + text + color + bg + w + h, () => {
    const [c, g] = canvas(w, h);
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.strokeStyle = color; g.lineWidth = 6; g.shadowColor = color; g.shadowBlur = 18; g.strokeRect(8, 8, w - 16, h - 16);
    let size = Math.floor(h * 0.62);
    g.font = `900 italic ${size}px Arial Black, Impact, sans-serif`;
    while (g.measureText(text).width > w - 40 && size > 10) { size -= 2; g.font = `900 italic ${size}px Arial Black, Impact, sans-serif`; }
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#fff'; g.shadowBlur = 24; g.fillText(text, w / 2, h / 2 + 2);
    g.fillStyle = color; g.globalAlpha = 0.55; g.fillText(text, w / 2, h / 2 + 2);
    return toTex(c, false);
  });
}

/** Petite étiquette (otages, bonus) */
export function labelTexture(text, color = '#3f6') {
  return memo('label:' + text + color, () => {
    const [c, g] = canvas(256, 64);
    g.fillStyle = 'rgba(0,0,0,.65)';
    g.beginPath(); g.roundRect ? g.roundRect(4, 4, 248, 56, 14) : g.rect(4, 4, 248, 56); g.fill();
    g.strokeStyle = color; g.lineWidth = 4; g.stroke();
    g.font = '900 34px Arial Black, Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = color; g.fillText(text, 128, 34);
    return toTex(c, false);
  });
}
