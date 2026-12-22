// Vue de route : ciel, montagnes photographiées, sol texturé, piste, repères et la R12 de dos, dessinés en 2D.
// La géométrie est celle du parcours (projection en perspective) : les embranchements sont exacts. Aucune bibliothèque.
// Monde : x vers l'est, y vers le nord, z vers le haut, en mètres. Cap h : 0 = nord, 90 = est.
import { pointAt, dirVec, angDiff } from './world.js';
import { lmPosition } from './trackview.js';

const D2R = Math.PI / 180;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const hash = (x, y, k = 0) => { let h = (x * 374761393 + y * 668265263 + k * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const NEAR = 1, FAR = 1000;
const CAM = { back: 13, up: 6.6, pitch: 13.5 * D2R }; // assez haut pour lire la forme d'un embranchement

// ground/haze/road : couleurs mélangées à la texture du sol ; tint : teinte des montagnes ; grade : étalonnage final
const TIME = {
  jour: { sky: ['#3d6f9f', '#93b4c6', '#ecdcbf'], sun: '#fffbe8', halo: '255,238,200', sunEl: 13, tint: 'rgba(214,190,170,.25)', ground: [168, 128, 92], haze: [222, 200, 170], road: 'rgba(238,212,172,.5)', edge: 'rgba(120,82,54,.34)', rut: 'rgba(122,86,58,.2)', dash: '#c99f74', green: ['#5a6f45', '#3c5233'], dune: ['#c99a68', '#a87648'], shade: 'rgba(60,34,22,.3)', beam: 0, grade: null, arrow: ['#1c46d8', 'rgba(255,255,255,.75)'] },
  coucher: { sky: ['#0d0a1c', '#4a2038', '#ff8a45'], sun: '#fff0c4', halo: '255,150,70', sunEl: 4, tint: 'rgba(92,30,34,.34)', ground: [98, 58, 40], haze: [206, 104, 62], road: 'rgba(214,146,96,.44)', edge: 'rgba(24,10,10,.42)', rut: 'rgba(52,24,18,.2)', dash: '#d99a6a', green: ['#4a4a2c', '#2c2f20'], dune: ['#7a4428', '#54291a'], shade: 'rgba(14,5,10,.5)', beam: .5, grade: ['#c9906e', .5], arrow: ['#ffcf3a', 'rgba(255,170,30,.45)'] },
  nuit: { sky: ['#04050d', '#0b1230', '#243058'], sun: '#eef2ff', halo: '150,175,255', sunEl: 19, tint: 'rgba(10,16,46,.78)', ground: [46, 46, 68], haze: [34, 42, 78], road: 'rgba(132,130,160,.42)', edge: 'rgba(4,4,14,.45)', rut: 'rgba(12,12,30,.24)', dash: '#8d8fb4', green: ['#26352f', '#172420'], dune: ['#30324e', '#20223a'], shade: 'rgba(0,0,8,.5)', beam: .95, grade: ['#6d7bb8', .62], arrow: ['#ffcf3a', 'rgba(255,170,30,.5)'] },
};
const SUN_AZ = 248;

// ---------------------------------------------------------------- matière du sol : grain, cailloux et bosses, en tuile de 512 × 512
const TX = 512, TM = TX - 1;
let tex = null;
function groundTexture() {
  if (tex) return tex;
  const L = new Float32Array(TX * TX);
  for (const [n, k] of [[8, 26], [32, 22], [128, 22], [256, 18]]) { // bruit de valeurs, plusieurs tailles
    const s = TX / n;
    for (let y = 0; y < TX; y++) for (let x = 0; x < TX; x++) {
      const u = x / s, v = y / s, a = Math.floor(u), b = Math.floor(v), f = u - a, h = v - b, p = f * f * (3 - 2 * f), q = h * h * (3 - 2 * h), r = (i, j) => hash((a + i) % n, (b + j) % n, n);
      L[y * TX + x] += ((r(0, 0) * (1 - p) + r(1, 0) * p) * (1 - q) + (r(0, 1) * (1 - p) + r(1, 1) * p) * q - .5) * k * 2;
    }
  }
  for (let i = 0; i < 1500; i++) { // cailloux : éclairés à gauche, ombre à droite
    const x = hash(i, 1) * TX, y = hash(i, 2) * TX, r = .8 + hash(i, 3) ** 5 * 7;
    for (let b = -Math.ceil(r); b <= r; b++) for (let a = -Math.ceil(r); a <= r * 2.4; a++) { const o = (((y + b) & TM) * TX) + ((x + a) & TM), d = Math.hypot(a, b) / r; if (d <= 1) L[o] = 34 - a / r * 46 - b / r * 14; else if (Math.hypot((a - r) / 1.5, b) / r < 1) L[o] -= 30; }
  }
  return (tex = L);
}
const horizon = {}; // photo des montagnes, teintée selon l'heure
let horizonImg = null;
function mountains(key, tint) {
  if (horizon[key]) return horizon[key];
  if (!horizonImg) { horizonImg = new Image(); horizonImg.src = 'img/horizon.webp'; }
  if (!horizonImg.complete || !horizonImg.naturalWidth) return null;
  const w = horizonImg.naturalWidth, h = horizonImg.naturalHeight, c = document.createElement('canvas'); c.width = w * 2; c.height = h;
  const g = c.getContext('2d'); g.drawImage(horizonImg, 0, 0); g.translate(w * 2, 0); g.scale(-1, 1); g.drawImage(horizonImg, 0, 0); // l'image puis son miroir : le tour d'horizon n'a pas de couture
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = tint; g.fillRect(0, 0, w * 2, h);
  return (horizon[key] = c);
}

let bounds = null;
/** Distance d'un point à la piste la plus proche (pour ne rien poser dessus). */
function clearOfRoad(map, x, y, min) {
  for (const e of map.edges) for (let i = 1; i < e.pts.length; i++) {
    const a = e.pts[i - 1], b = e.pts[i], dx = b[0] - a[0], dy = b[1] - a[1];
    const t = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    if (Math.hypot(a[0] + dx * t - x, a[1] + dy * t - y) < min) return false;
  }
  return true;
}
const CELL = 34;
function decoAt(map, cx, cy) {
  if (!bounds || bounds.map !== map) bounds = { map, cells: new Map() };
  const k = cx + ',' + cy, c = bounds.cells;
  if (c.has(k)) return c.get(k);
  let out = null; const r = hash(cx, cy);
  if (r < .42) {
    const x = (cx + hash(cx, cy, 2)) * CELL, y = (cy + hash(cx, cy, 5)) * CELL, q = hash(cx, cy, 11);
    const t = q < .38 ? 'tuft' : q < .7 ? 'rock' : q < .9 ? 'bush' : 'palm';
    if (clearOfRoad(map, x, y, t === 'dune' ? 30 : 11)) out = { x, y, t, s: .75 + hash(cx, cy, 17) * .7, f: hash(cx, cy, 23) < .5 ? -1 : 1 };
  }
  c.set(k, out);
  return out;
}

// ---------------------------------------------------------------- dessins : origine au sol, unité = 1 m, y vers le haut négatif
const poly = (g, pts, col) => { g.fillStyle = col; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fill(); };
const box = (g, x, y, w, h, col, r = 0) => { g.fillStyle = col; g.beginPath(); r ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); g.fill(); };
const disc = (g, x, y, rx, ry, col) => { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 6.2832); g.fill(); };
const WALL = '#cf7d4c', WALL2 = '#a95b36', TOP = '#e29a63', DARK = '#5a2f26';

function palm(g, T, s = 1, lean = .5) {
  g.save(); g.scale(s, s);
  g.lineCap = 'round'; g.strokeStyle = '#9a6238'; g.lineWidth = .55;
  g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(-lean * .6, -4, lean, -7.6); g.stroke();
  const cx = lean, cy = -7.7;
  [[-3.6, .9], [-3.3, -1.1], [-1.7, -2.4], [.4, -2.8], [2.2, -2.1], [3.5, -.7], [3.5, 1.2], [-2, 2.1], [2, 2.3]].forEach(([dx, dy], i) => {
    g.fillStyle = T.green[i % 2]; g.beginPath(); g.moveTo(cx, cy);
    g.quadraticCurveTo(cx + dx * .55, cy + dy * .4 - 1.25, cx + dx, cy + dy);
    g.quadraticCurveTo(cx + dx * .5, cy + dy * .55 - .1, cx, cy); g.fill();
  });
  disc(g, cx - .25, cy + .45, .3, .3, '#d98a2b'); disc(g, cx + .35, cy + .5, .3, .3, '#c97a22');
  g.restore();
}
const LM = {
  palmier: { h: 11, w: 8, d: (g, T) => { palm(g, T, 1.25, .7); palm(g, T, .85, -1.6); } },
  arbre: { h: 9.5, w: 11, d: (g, T) => {
    g.lineCap = 'round'; g.strokeStyle = '#7b4a2e'; g.lineWidth = .8; g.beginPath(); g.moveTo(0, 0); g.lineTo(.1, -4); g.moveTo(.1, -3.4); g.lineTo(-2.6, -6); g.moveTo(.1, -3.6); g.lineTo(2.8, -6.2); g.stroke();
    disc(g, 0, -6.7, 5.4, 1.9, T.green[1]); disc(g, -1.6, -7.5, 3.4, 1.5, T.green[0]); disc(g, 2, -7.7, 2.9, 1.4, T.green[0]);
  } },
  muret: { h: 2.4, w: 13, d: (g) => { box(g, -6.5, -2, 13, 2, WALL2); box(g, -6.5, -2.4, 13, .7, TOP); g.fillStyle = 'rgba(60,25,15,.28)'; for (let i = 0; i < 6; i++) { g.fillRect(-6 + i * 2.2, -1.5, 1.6, .14); g.fillRect(-5 + i * 2.1, -.8, 1.5, .14); } } },
  puits: { h: 5.4, w: 6, d: (g) => {
    g.strokeStyle = '#7b4a2e'; g.lineWidth = .34; g.beginPath(); g.moveTo(-2, 0); g.lineTo(-2, -4.8); g.moveTo(2, 0); g.lineTo(2, -4.8); g.moveTo(-2.7, -4.8); g.lineTo(2.7, -4.8); g.stroke();
    g.lineWidth = .12; g.beginPath(); g.moveTo(0, -4.8); g.lineTo(0, -2.7); g.stroke(); box(g, -.45, -2.9, .9, .9, '#2437c4', .15);
    box(g, -2.4, -1.7, 4.8, 1.7, '#e7d3b2'); disc(g, 0, -1.7, 2.4, .6, '#fff4dc'); disc(g, 0, -1.7, 1.8, .4, DARK);
  } },
  ruine: { h: 6, w: 11, d: (g) => { poly(g, [[-5.5, 0], [-5.5, -4.4], [-4.3, -5.2], [-3.4, -3.8], [-2, -4.2], [-1.2, -2.6], [.6, -2.9], [1.2, -5.6], [3, -5.9], [3.6, -4.4], [5.4, -4], [5.4, 0]], WALL); poly(g, [[3, -5.9], [3.6, -4.4], [5.4, -4], [5.4, 0], [3, 0]], WALL2); box(g, -1.6, -2.1, 1.9, 2.1, DARK); box(g, -4.4, -3, .9, 1.1, DARK); } },
  borne: { h: 3.2, w: 2.4, d: (g) => { box(g, -1, -2.9, 2, 2.9, '#fff', .9); g.save(); g.beginPath(); g.roundRect(-1, -2.9, 2, 2.9, .9); g.clip(); box(g, -1, -2.9, 2, 1.2, '#f9c80e'); g.restore(); box(g, -1.25, -.35, 2.5, .35, '#d9cdb8'); } },
  cairn: { h: 3.4, w: 4, d: (g) => { disc(g, 0, -.5, 2, .7, '#7c5a50'); disc(g, .1, -1.35, 1.45, .6, '#9b7465'); disc(g, -.1, -2.1, 1.05, .5, '#7c5a50'); disc(g, .05, -2.75, .7, .42, '#b58d79'); } },
  pylone: { h: 19, w: 7, d: (g) => { g.strokeStyle = '#4a4f7d'; g.lineWidth = .3; g.beginPath(); g.moveTo(-2.6, 0); g.lineTo(-.4, -18); g.lineTo(.4, -18); g.lineTo(2.6, 0); for (let i = 0; i < 6; i++) { const a = 2.6 - i * .38, b = 2.6 - (i + 1) * .38, y = -i * 3, z = -(i + 1) * 3; g.moveTo(-a, y); g.lineTo(b, z); g.moveTo(a, y); g.lineTo(-b, z); } g.moveTo(-3.6, -14); g.lineTo(3.6, -14); g.moveTo(-2.8, -16.4); g.lineTo(2.8, -16.4); g.stroke(); } },
  antenne: { h: 17, w: 5, d: (g) => { for (let i = 0; i < 6; i++) box(g, -.3, -(i + 1) * 2.7, .6, 2.7, i % 2 ? '#fff' : '#d7261e'); g.strokeStyle = 'rgba(40,40,80,.5)'; g.lineWidth = .1; g.beginPath(); g.moveTo(0, -14); g.lineTo(-4, 0); g.moveTo(0, -14); g.lineTo(4, 0); g.stroke(); g.strokeStyle = '#d7261e'; g.lineWidth = .28; for (const r of [1.1, 1.9]) { g.beginPath(); g.arc(0, -16.4, r, -2.5, -.65); g.stroke(); } } },
  village: { h: 9, w: 19, d: (g, T) => { box(g, -9, -4.4, 6, 4.4, WALL2); box(g, -4, -6.6, 5.4, 6.6, WALL); box(g, 1, -5, 8, 5, TOP); box(g, 5, -8, 3, 8, WALL); for (const x of [5, 6.1, 7.2]) box(g, x, -8.7, .8, .8, WALL); for (const [x, y] of [[-7.4, -3], [-2.6, -5], [-.6, -5], [2.2, -3.4], [6, -6.4]]) box(g, x, y, .8, 1.1, DARK); box(g, -2, -2.3, 1.5, 2.3, '#2437c4'); g.translate(10, 0); palm(g, T, .8, .4); } },
  mosquee: { h: 15, w: 14, d: (g) => { box(g, -6, -4.6, 9, 4.6, '#fff4dc'); g.fillStyle = '#2f8f66'; g.beginPath(); g.arc(-1.5, -4.6, 2.6, Math.PI, 0); g.fill(); box(g, 3.4, -12, 2.6, 12, '#f3d9ae'); box(g, 3, -12.6, 3.4, .8, '#2f8f66'); box(g, 4, -14.2, 1.4, 1.7, '#fff4dc'); box(g, -2.5, -2.6, 2, 2.6, '#2f8f66'); } },
  drapeau: { h: 8, w: 6, d: (g, T, t) => { box(g, -.13, -7.8, .26, 7.8, '#fff'); const w = Math.sin(t * 3) * .25; g.fillStyle = '#d7261e'; g.beginPath(); g.moveTo(.1, -7.7); g.quadraticCurveTo(2, -8.3 + w, 4, -7.6 - w); g.lineTo(4, -5.3 - w); g.quadraticCurveTo(2, -6 + w, .1, -5.4); g.fill(); } },
  panneau: { h: 5.2, w: 7, d: (g) => { box(g, -2.6, -3, .3, 3, '#4a4f7d'); box(g, 2.3, -3, .3, 3, '#4a4f7d'); box(g, -3.4, -5, 6.8, 2.6, '#fff', .35); box(g, -3.1, -4.7, 6.2, 2, '#2437c4', .22); g.fillStyle = '#fff'; g.font = '800 1.35px "Bricolage Grotesque", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('RALLYE', 0, -3.66); } },
  arche: { h: 11, w: 24, over: true, d: (g) => {
    for (const s of [-1, 1]) { box(g, s * 9 - 2.4, -9.4, 4.8, 9.4, s < 0 ? WALL : WALL2); for (let i = 0; i < 3; i++) box(g, s * 9 - 2.4 + i * 1.8, -10.5, 1.2, 1.2, s < 0 ? WALL : WALL2); }
    g.fillStyle = TOP; g.beginPath(); g.moveTo(-6.7, -9.4); g.lineTo(6.7, -9.4); g.lineTo(6.7, -4.2); g.quadraticCurveTo(5.6, -7.6, 0, -8.1); g.quadraticCurveTo(-5.6, -7.6, -6.7, -4.2); g.closePath(); g.fill();
    g.strokeStyle = '#2437c4'; g.lineWidth = .6; g.beginPath(); g.moveTo(-6.4, 0); g.lineTo(-6.4, -4.2); g.quadraticCurveTo(-5.4, -7.3, 0, -7.8); g.quadraticCurveTo(5.4, -7.3, 6.4, -4.2); g.lineTo(6.4, 0); g.stroke();
    box(g, -4.6, -11.2, 9.2, 2.2, '#f9c80e', .3); g.fillStyle = '#10184a'; g.font = '800 1.6px "Bricolage Grotesque", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ARRIVÉE', 0, -10);
  } },
};
const DECO = {
  tuft: (g, T) => { g.strokeStyle = T.green[0]; g.lineWidth = .16; g.lineCap = 'round'; for (let i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(i * .12, 0); g.quadraticCurveTo(i * .2, -.6, i * .42, -1.1 + Math.abs(i) * .14); g.stroke(); } },
  bush: (g, T) => { disc(g, 0, -.7, 1.7, .9, T.green[1]); disc(g, -.4, -1, 1, .6, T.green[0]); },
  rock: (g, T) => { const c = (k) => `rgb(${T.ground.map(v => Math.min(255, v * k))})`; g.scale(.62, .62); poly(g, [[-1.8, 0], [-1.5, -.8], [-.9, -1.35], [-.1, -1.55], [.8, -1.2], [1.5, -.6], [1.8, 0]], c(1.25)); poly(g, [[-.1, -1.55], [.8, -1.2], [1.5, -.6], [1.8, 0], [.5, 0], [.3, -.7]], c(.62)); poly(g, [[-1.5, -.8], [-.9, -1.35], [-.1, -1.55], [-.5, -.95]], c(1.6)); },
  palm: (g, T) => palm(g, T, 1, .8),
  dune: (g, T) => { g.fillStyle = T.dune[0]; g.beginPath(); g.moveTo(-15, 0); g.quadraticCurveTo(-6, -.6, 1, -5); g.quadraticCurveTo(4, -1.6, 14, 0); g.fill(); g.fillStyle = T.dune[1]; g.beginPath(); g.moveTo(1, -5); g.quadraticCurveTo(4, -1.6, 14, 0); g.lineTo(-3, 0); g.quadraticCurveTo(3, -2, 1, -5); g.fill(); },
};

/** La R12 n° 134 vue de dos, largeur 1,9 unité, posée sur l'origine. */
function carBack(g, st) {
  disc(g, 0, .02, 1.28, .17, 'rgba(30,14,40,.34)');
  for (const s of [-1, 1]) { box(g, s * .74 - .17, -.42, .34, .44, '#191c33', .08); box(g, s * .74 - .15, -.03, .3, .05, '#0d0f20', .02); }
  g.save(); g.translate(0, st.bob); g.rotate(st.roll);
  // habitacle
  g.fillStyle = '#eeb800'; g.beginPath(); g.moveTo(-.78, -.86); g.lineTo(-.6, -1.4); g.quadraticCurveTo(-.56, -1.5, -.42, -1.51); g.lineTo(.42, -1.51); g.quadraticCurveTo(.56, -1.5, .6, -1.4); g.lineTo(.78, -.86); g.fill();
  g.fillStyle = '#1f2a55'; g.beginPath(); g.moveTo(-.67, -.88); g.lineTo(-.52, -1.36); g.quadraticCurveTo(-.5, -1.41, -.42, -1.41); g.lineTo(.42, -1.41); g.quadraticCurveTo(.5, -1.41, .52, -1.36); g.lineTo(.67, -.88); g.fill();
  for (const s of [-1, 1]) { disc(g, s * .27, -1.1, .12, .14, '#f5f1e6'); box(g, s * .27 - .19, -1, .38, .14, '#10162f', .06); }
  poly(g, [[-.48, -1.4], [-.28, -1.4], [-.42, -.89], [-.63, -.89]], 'rgba(255,255,255,.17)');
  // toit : barre de phares
  box(g, -.34, -1.64, .68, .12, '#14182f', .04); for (let i = 0; i < 4; i++) box(g, -.3 + i * .155, -1.615, .125, .07, '#5c668f', .02);
  // caisse
  g.fillStyle = ((q) => { q.addColorStop(0, '#ffe27a'); q.addColorStop(.22, '#f3bd0c'); q.addColorStop(.75, '#c98f06'); q.addColorStop(1, '#8d5f04'); return q; })(g.createLinearGradient(0, -.92, 0, -.3)); g.beginPath(); g.roundRect(-.93, -.92, 1.86, .62, [.16, .16, .05, .05]); g.fill();
  g.fillStyle = '#ffdf5a'; g.beginPath(); g.roundRect(-.85, -.9, 1.7, .09, .05); g.fill();
  g.fillStyle = ((q) => { q.addColorStop(0, '#c9241b'); q.addColorStop(1, '#5e0f0b'); return q; })(g.createLinearGradient(0, -.47, 0, -.23)); g.beginPath(); g.roundRect(-.93, -.47, 1.86, .24, [0, 0, .08, .08]); g.fill();
  // feux, numéro, pare-chocs
  const red = st.brake > .3 ? '#ff4334' : '#c9201a';
  for (const s of [-1, 1]) {
    if (st.brake > .3) { const h = g.createRadialGradient(s * .7, -.6, 0, s * .7, -.6, .5); h.addColorStop(0, 'rgba(255,70,50,.7)'); h.addColorStop(1, 'rgba(255,70,50,0)'); g.fillStyle = h; g.fillRect(s * .7 - .5, -1.1, 1, 1); }
    box(g, s * .7 - .17, -.7, .34, .17, red, .03); box(g, s * .7 + (s < 0 ? -.17 : .07), -.7, .1, .17, '#f08a1d', .03);
  }
  box(g, -.25, -.77, .5, .3, '#fff', .03); g.fillStyle = '#10184a'; g.font = '800 .27px "Bricolage Grotesque", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('134', 0, -.61);
  box(g, -.97, -.33, 1.94, .11, '#c9cfe2', .05); box(g, -.97, -.33, 1.94, .035, '#fff', .02);
  g.restore();
}

/** Crée la scène dans un canvas. opts.guided : la bonne route est fléchée sur la piste. */
export function createScene(canvas, run, opts = {}) {
  const map = run.map, still = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cam = { h: run.car.pos().h, t: 0, last: 0, roll: 0, brake: 0, pv: 0, ph: run.car.pos().h };
  const dust = [];
  let key = TIME[opts.time] ? opts.time : 'coucher', T = TIME[key], night = key === 'nuit';
  const gc = document.createElement('canvas'), gg = gc.getContext('2d'), hc = document.createElement('canvas'), hg = hc.getContext('2d'); let gi = null; // sol calculé point par point, en petit

  /** Points au sol le long de la route à suivre, tous les `step` mètres. */
  const ahead = (edgeAfter, from, to, step) => {
    const c = run.car, out = [], d0 = c.distToNext();
    const odo = c.odo % step; // les flèches restent posées au sol pendant que la voiture avance
    for (let d = from + step - odo; d < to; d += step) {
      if (d < d0) { const q = pointAt(c.e, c.s + c.dir * d); out.push({ x: q.x, y: q.y, h: c.dir > 0 ? q.h : q.h + 180, d }); }
      else if (edgeAfter != null) { const e = map.edges[edgeAfter], fwd = e.a === c.nextNode(), s = d - d0; if (s > e.len) break; const q = pointAt(e, fwd ? s : e.len - s); out.push({ x: q.x, y: q.y, h: fwd ? q.h : q.h + 180, d }); }
    }
    return out;
  };

  function render() {
    const dpr = Math.min(2, window.devicePixelRatio || 1), W = canvas.clientWidth, H = canvas.clientHeight;
    if (!W || !H) return;
    if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
    const g = canvas.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const now = performance.now(), dt = cam.last ? Math.min(.1, (now - cam.last) / 1000) * (run.paused ? 0 : 1) : 0; cam.last = now; cam.t += dt;
    const car = run.car, p = car.pos(), v = car.v || 0;
    cam.h = (cam.h + angDiff(p.h, cam.h) * (1 - Math.exp(-dt * 2.6)) + 360) % 360;
    const turn = dt > 0 ? angDiff(p.h, cam.ph) / dt : 0; cam.ph = p.h;
    cam.roll += (clamp(turn * .003, -.05, .05) - cam.roll) * Math.min(1, dt * 5);
    cam.brake = clamp(cam.brake + (((v < cam.pv - .02) || (car.target === 0 && v > .1)) ? 6 : -6) * dt, 0, 1); cam.pv = v;

    const [fx, fy] = dirVec(cam.h), rx = fy, ry = -fx, ca = Math.cos(CAM.pitch), sa = Math.sin(CAM.pitch);
    const Cx = p.x - fx * CAM.back, Cy = p.y - fy * CAM.back, Cz = CAM.up;
    const F = Math.max(H * .98, W * .62), cx = W / 2, hor = H * .36, cy = hor + F * Math.tan(CAM.pitch);
    const toCam = (x, y, z = 0) => { const dx = x - Cx, dy = y - Cy, dz = z - Cz, fw = dx * fx + dy * fy; return [dx * rx + dy * ry, fw * sa + dz * ca, fw * ca - dz * sa]; };
    const proj = (c) => [cx + c[0] / c[2] * F, cy - c[1] / c[2] * F];

    // ---- ciel et astre
    const sky = g.createLinearGradient(0, 0, 0, hor); T.sky.forEach((c, i) => sky.addColorStop(i / 2, c));
    g.fillStyle = sky; g.fillRect(0, 0, W, hor + 2);
    if (night) { g.fillStyle = '#fff'; for (let i = 0; i < 90; i++) { const az = angDiff(hash(i, 1) * 360, cam.h); if (Math.abs(az) > 60) continue; g.globalAlpha = .35 + hash(i, 3) * .6; const r = .6 + hash(i, 4) * 1.1; g.beginPath(); g.arc(cx + Math.tan(az * D2R) * F, hash(i, 2) * hor * .8, r, 0, 6.3); g.fill(); } g.globalAlpha = 1; }
    const sr = clamp(angDiff(SUN_AZ, cam.h), -180, 180);
    if (Math.abs(sr) < 70) {
      const sx = cx + Math.tan(sr * D2R) * F, sy = Math.max(H * .08, hor - F * Math.tan(T.sunEl * D2R)), r = H * (night ? .045 : .07);
      const gl = g.createRadialGradient(sx, sy, r * .8, sx, sy, r * 6); gl.addColorStop(0, `rgba(${T.halo},.85)`); gl.addColorStop(.3, `rgba(${T.halo},.3)`); gl.addColorStop(1, `rgba(${T.halo},0)`);
      g.fillStyle = gl; g.fillRect(sx - r * 6, 0, r * 12, hor); disc(g, sx, sy, r, r, T.sun);
    }
    // ---- montagnes : la photo, déroulée autour de la voiture (image et miroir : 120°)
    const mt = mountains(key, T.tint);
    if (mt) {
      const mh = H * .25, pw = mt.width / 120, st = 4, w = Math.round(W), h = Math.round(mh); // d'abord à part, en pixels entiers : pas de couture entre les bandes
      if (hc.width !== w || hc.height !== h) { hc.width = w; hc.height = h; } hg.clearRect(0, 0, w, h);
      for (let x = 0; x < w; x += st) { const a = Math.atan((x - cx) / F) / D2R, n = (Math.atan((x + st - cx) / F) / D2R - a) * pw, u = (((cam.h + a) % 120 + 120) % 120) * pw; hg.drawImage(mt, Math.min(u, mt.width - n - 1), 0, n, mt.height, x, 0, st, h); }
      g.drawImage(hc, 0, hor - mh * .93, W, mh);
    }
    // ---- sol : la texture en perspective, noyée dans la brume au loin
    const tx = groundTexture(), gw = Math.round(Math.min(440, W * .7)), gh = Math.max(40, Math.round((H - hor) * gw / W * 1.25));
    if (gc.width !== gw || gc.height !== gh) { gc.width = gw; gc.height = gh; gi = gg.createImageData(gw, gh); }
    const D = gi.data, [R0, G0, B0] = T.ground, [R1, G1, B1] = T.haze;
    for (let j = 0, o = 0; j < gh; j++) {
      const Y = -((hor + (j + .5) * (H - hor) / gh) - cy) / F, dz = Y * ca - sa, t = dz < -.002 ? Cz / -dz : 2500, fw = t * (Y * sa + ca), sd = t / F * W / gw;
      const k = Math.min(1, 26 / t), fog = 1 - Math.exp(-t / 210), edge = .72 + .28 * Math.min(1, t / 16);
      let X = Cx + fx * fw - rx * cx / F * t, Yw = Cy + fy * fw - ry * cx / F * t; const ax = rx * sd, ay = ry * sd;
      for (let i = 0; i < gw; i++, o += 4, X += ax, Yw += ay) {
        const a = tx[((Yw * 22) & TM) * TX + ((X * 22) & TM)] * k, b = tx[((Yw * 1.7) & TM) * TX + ((X * 1.7) & TM)] * (1 - fog);
        const l = (1 + (a + b * .7) / 105) * edge;
        D[o] = (R0 * l) * (1 - fog) + R1 * fog; D[o + 1] = (G0 * l) * (1 - fog) + G1 * fog; D[o + 2] = (B0 * l) * (1 - fog) + B1 * fog; D[o + 3] = 255;
      }
    }
    gg.putImageData(gi, 0, 0); g.imageSmoothingEnabled = true; g.drawImage(gc, 0, hor, W, H - hor);
    const hz = g.createLinearGradient(0, hor - H * .07, 0, hor + H * .035); hz.addColorStop(0, `rgba(${T.haze},0)`); hz.addColorStop(.66, `rgba(${T.haze},.42)`); hz.addColorStop(1, `rgba(${T.haze},0)`); g.fillStyle = hz; g.fillRect(0, hor - H * .07, W, H * .105);

    // ---- pistes : rubans projetés, coupés au plan proche
    const clip = (pg) => { const out = []; for (let k = 0; k < pg.length; k++) { const a = pg[k], b = pg[(k + 1) % pg.length], ia = a[2] >= NEAR, ib = b[2] >= NEAR; if (ia) out.push(a); if (ia !== ib) { const t = (NEAR - a[2]) / (b[2] - a[2]); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, NEAR]); } } return out; };
    const face = (pts3) => { if (pts3.every(c => c[2] < NEAR) || pts3.every(c => c[2] > FAR)) return; const q = clip(pts3); if (q.length < 3) return; q.forEach((c, n) => { const [x, y] = proj(c); n ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath(); };
    const ribbon = (e, half, off = 0) => { for (let k = 1; k < e.pts.length; k++) {
      const A = e.pts[k - 1], B = e.pts[k], P = e.pts[k - 2] || A, N = e.pts[k + 1] || B;
      const n = (a, b) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / L, -(b[0] - a[0]) / L]; }, na = n(P, B), nb = n(A, N);
      face([toCam(A[0] + na[0] * (off - half), A[1] + na[1] * (off - half)), toCam(A[0] + na[0] * (off + half), A[1] + na[1] * (off + half)), toCam(B[0] + nb[0] * (off + half), B[1] + nb[1] * (off + half)), toCam(B[0] + nb[0] * (off - half), B[1] + nb[1] * (off - half))]);
    } };
    const round = (n, r) => { const q = []; for (let k = 0; k < 14; k++) q.push(toCam(n.x + Math.cos(k / 14 * 6.2832) * r, n.y + Math.sin(k / 14 * 6.2832) * r)); face(q); };
    // bords fondus (trois largeurs), piste claire et tassée, deux ornières
    for (const [half, col] of [[6.6, T.edge], [5.7, T.edge], [4.9, T.road], [4.1, T.road]]) {
      for (const kind of ['', 'goudron']) { g.fillStyle = kind && half < 5 ? 'rgba(58,56,62,.8)' : col; g.beginPath(); for (const e of map.edges) if ((e.surface === 'goudron') === !!kind) { ribbon(e, half); round(map.nodes.get(e.a), half); round(map.nodes.get(e.b), half); } g.fill('nonzero'); }
    }
    g.fillStyle = T.rut; for (const w of [.62, .34]) { g.beginPath(); for (const e of map.edges) { ribbon(e, w, -1.5); ribbon(e, w, 1.5); } g.fill(); }

    // ---- flèches au sol : la bonne route (bleu), et la sortie choisie si elle est différente (rouge)
    const up = car.upcoming(), sel = up.idx >= 0 && up.list.length ? up.list[up.idx].edge : null;
    const ri = run.R.nodes.indexOf(up.node), good = !run.offRoute && ri >= 0 ? run.R.edges[ri] ?? null : null;
    const chevrons = (edge, from, col, glow = 'rgba(0,0,0,.3)') => { g.save(); g.fillStyle = col; g.shadowColor = glow; g.shadowBlur = 14 * dpr; for (const q of ahead(edge, from, Math.min(150, up.dist + 95), 11)) {
      const [dx, dy] = dirVec(q.h), nx = dy, ny = -dx, at = (f, s) => toCam(q.x + dx * f + nx * s, q.y + dy * f + ny * s);
      g.globalAlpha = clamp((150 - q.d) / 60, 0, 1); g.beginPath(); face([at(2.6, 0), at(-.6, 2.5), at(-2.6, 2.5), at(.6, 0)]); face([at(2.6, 0), at(-.6, -2.5), at(-2.6, -2.5), at(.6, 0)]); g.fill();
    } g.restore(); };
    if (opts.guided && good != null) { chevrons(good, 8, ...T.arrow); if (sel != null && sel !== good && up.dist < 200) chevrons(sel, Math.max(8, up.dist + 4), '#ff3b2a', 'rgba(255,40,20,.6)'); }
    else if (!opts.guided && sel != null && up.list.length > 1 && up.dist < 200) chevrons(sel, Math.max(8, up.dist + 4), '#fff');

    // ---- décor et repères, du plus loin au plus près
    const items = [], dx0 = Math.floor((p.x + fx * 170) / CELL), dy0 = Math.floor((p.y + fy * 170) / CELL);
    for (let i = -7; i <= 7; i++) for (let j = -7; j <= 7; j++) { const d = decoAt(map, dx0 + i, dy0 + j); if (d) items.push({ x: d.x, y: d.y, d, s: d.s }); }
    for (const [id, n] of map.nodes) for (const m of n.lm || []) {
      if (m.type === 'gue' || m.type === 'oued') { const c = toCam(n.x, n.y); if (c[2] > 4 && c[2] < 500) { const h = map.arrHead.get(id) || 0, [hx, hy] = dirVec(h); g.fillStyle = night ? '#4d6cc4' : '#5bb7d8'; g.beginPath(); for (let k = -4; k < 4; k++) { const a = k * 5, b = a + 5, w = (z) => 2.6 + Math.sin(z * .5) * .8, P = (s, f) => toCam(n.x + hy * s + hx * f, n.y - hx * s + hy * f); face([P(a, -w(a)), P(b, -w(b)), P(b, w(b)), P(a, w(a))]); } g.fill(); } }
      const q = LM[m.type] && LM[m.type].over ? n : lmPosition(map, id, m);
      items.push({ x: q.x, y: q.y, m, node: id, s: 1.25 });
    }
    const list = items.map(o => ({ o, c: toCam(o.x, o.y) })).filter(o => o.c[2] > 4 && o.c[2] < (o.o.m ? 700 : 330)).sort((a, b) => b.c[2] - a.c[2]);
    const labels = [], carZ = toCam(p.x, p.y)[2];
    const put = ({ o, c }) => {
      const [x, y] = proj(c), k = F / c[2] * o.s, A = o.m && LM[o.m.type];
      const wide = (A ? A.w : o.d && o.d.t === 'dune' ? 30 : 8) * k; if (x < -wide || x > W + wide) return;
      g.save(); g.translate(x, y); g.globalAlpha = clamp(((o.m ? 700 : 330) - c[2]) / 90, 0, 1);
      if (!o.d || o.d.t !== 'dune') disc(g, k * .8, 0, (A ? A.w * .42 : 1.8) * k, (A ? .5 : .28) * k, T.shade);
      g.scale(k * (o.d ? o.d.f : 1), k);
      if (A) A.d(g, T, still ? 0 : cam.t); else if (o.d) DECO[o.d.t](g, T);
      g.restore();
      if (o.m && o.node === up.node && up.dist < 420 && !(A && A.over)) labels.push({ x, y: A ? y - A.h * k : y - 2.5 * k, t: o.m.label });
    };
    list.filter(o => o.c[2] >= carZ).forEach(put);
    // étalonnage : tout le décor prend la lumière de l'heure, puis les phares éclairent la piste
    if (T.grade) { g.save(); g.globalCompositeOperation = 'multiply'; g.globalAlpha = T.grade[1]; g.fillStyle = T.grade[0]; g.fillRect(0, hor - H * .02, W, H); g.restore(); }
    if (T.beam) {
      const [ddx, ddy] = dirVec(p.h), [bx, by] = proj(toCam(p.x + ddx * 13, p.y + ddy * 13)), bw = H * .5;
      g.save(); g.globalCompositeOperation = 'screen'; g.translate(bx, by); g.scale(1, .42); const bg = g.createRadialGradient(0, 0, 0, 0, 0, bw); bg.addColorStop(0, `rgba(255,214,140,${T.beam * .75})`); bg.addColorStop(.45, `rgba(255,190,110,${T.beam * .28})`); bg.addColorStop(1, 'rgba(255,180,90,0)'); g.fillStyle = bg; g.fillRect(-bw, -bw, bw * 2, bw * 2); g.restore();
    }

    // ---- poussière puis voiture
    const [dx, dy] = dirVec(p.h);
    if (v > 3 && dt > 0 && !still && Math.random() < v * dt * 1.6) { const s = Math.random() < .5 ? -.8 : .8; dust.push({ x: p.x - dx * 1.6 + dy * s, y: p.y - dy * 1.6 - dx * s, z: .3, a: 0, l: .9 + Math.random() * .7, r: .5 + Math.random() * .4, s }); }
    for (let i = dust.length - 1; i >= 0; i--) { const q = dust[i]; q.a += dt; q.z += dt * .8; q.x += dy * q.s * dt * 1.2; q.y -= dx * q.s * dt * 1.2; if (q.a > q.l) dust.splice(i, 1); }
    const puff = (q) => { const c = toCam(q.x, q.y, q.z); if (c[2] < 2) return; const [x, y] = proj(c), k = q.a / q.l, r = (q.r + k * 1.5) * F / c[2]; g.globalAlpha = .5 * (1 - k); const du = g.createRadialGradient(x, y, 0, x, y, r * 1.5); du.addColorStop(0, `rgba(${T.haze},.8)`); du.addColorStop(1, `rgba(${T.haze},0)`); g.fillStyle = du; g.fillRect(x - r * 1.5, y - r * 1.5, r * 3, r * 3); g.globalAlpha = 1; };
    const [mx, my] = proj(toCam(p.x, p.y)), ks = F / carZ * 1.45;
    g.save(); g.translate(mx, my); g.scale(ks, ks);
    carBack(g, { bob: v > 1 && !still ? Math.sin(cam.t * 17) * .012 * Math.min(1, v / 8) : 0, roll: cam.roll, brake: cam.brake });
    if (T.grade) { // la voiture prend aussi la lumière du soir : dessous sombre, liseré chaud sur le toit
      const sh = g.createLinearGradient(0, -1.6, 0, .05); sh.addColorStop(0, 'rgba(255,170,90,.16)'); sh.addColorStop(.35, 'rgba(20,6,14,.08)'); sh.addColorStop(1, 'rgba(12,4,12,.5)'); g.fillStyle = sh; g.beginPath(); g.moveTo(-.95, 0); g.lineTo(-.95, -.8); g.lineTo(-.78, -.88); g.lineTo(-.58, -1.48); g.lineTo(-.36, -1.64); g.lineTo(.36, -1.64); g.lineTo(.58, -1.48); g.lineTo(.78, -.88); g.lineTo(.95, -.8); g.lineTo(.95, 0); g.fill();
    }
    g.restore();
    dust.forEach(puff);
    list.filter(o => o.c[2] < carZ).forEach(put);

    const vg = g.createRadialGradient(W / 2, H * .5, H * .35, W / 2, H * .5, Math.hypot(W, H) * .58); vg.addColorStop(0, 'rgba(6,4,10,0)'); vg.addColorStop(1, `rgba(6,4,10,${key === 'jour' ? .35 : .62})`); g.fillStyle = vg; g.fillRect(0, 0, W, H);

    // ---- étiquettes des repères de la prochaine case
    g.font = `700 ${clamp(W * .022, 14, 19)}px "Bricolage Grotesque", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const l of labels) { const w = g.measureText(l.t).width + 20, h = clamp(W * .04, 26, 34), x = clamp(l.x, w / 2 + 8, W - w / 2 - 8), y = clamp(l.y - h * .8, h, H - h); box(g, x - w / 2, y - h / 2, w, h, 'rgba(12,10,16,.86)', 8); poly(g, [[x - 6, y + h / 2 - 1], [x + 6, y + h / 2 - 1], [x, y + h / 2 + 7]], 'rgba(12,10,16,.86)'); g.fillStyle = '#ffe9c4'; g.fillText(l.t, x, y + 1); }
  }
  return { render, setTime(t) { key = TIME[t] ? t : 'coucher'; T = TIME[key]; night = key === 'nuit'; } };
}
