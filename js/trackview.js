// Vue de piste « cap en haut » centrée sur la voiture (canvas).
// Le terrain est ancré au monde : le sable, les cailloux et les touffes défilent avec la voiture.
import { pointAt, dirVec } from './world.js';
import { ICONS } from './icons.js';

const D2R = Math.PI / 180;
const PATHS = {};
const path = (t) => PATHS[t] || (PATHS[t] = new Path2D(ICONS[t] || ICONS.panneau));

// ---------------------------------------------------------------- aléa déterministe
const hash = (x, y, k = 0) => {
  let h = (x * 374761393 + y * 668265263 + k * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

// ---------------------------------------------------------------- texture de sable
let sand = null;
function sandTile() {
  if (sand) return sand;
  const S = 256;
  sand = document.createElement('canvas'); sand.width = sand.height = S;
  const g = sand.getContext('2d');
  g.fillStyle = '#dcb984'; g.fillRect(0, 0, S, S);
  // taches douces
  for (let i = 0; i < 26; i++) {
    const x = Math.random() * S, y = Math.random() * S, r = 20 + Math.random() * 60;
    for (const [dx, dy] of [[0, 0], [S, 0], [-S, 0], [0, S], [0, -S]]) {
      const gr = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
      const light = Math.random() < 0.5;
      gr.addColorStop(0, light ? 'rgba(250,228,185,0.35)' : 'rgba(176,130,75,0.22)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(x + dx - r, y + dy - r, 2 * r, 2 * r);
    }
  }
  // rides du vent
  g.strokeStyle = 'rgba(150,105,55,0.13)'; g.lineWidth = 1.2;
  for (let i = 0; i < 46; i++) {
    const y = Math.random() * S, x = Math.random() * S, L = 20 + Math.random() * 50;
    g.beginPath(); g.moveTo(x, y);
    g.bezierCurveTo(x + L * 0.3, y - 3, x + L * 0.7, y + 3, x + L, y); g.stroke();
  }
  // grain
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = Math.random() < 0.55 ? 'rgba(120,80,35,0.16)' : 'rgba(255,245,215,0.22)';
    g.fillRect(Math.random() * S, Math.random() * S, 1, 1);
  }
  return sand;
}

// ---------------------------------------------------------------- décor procédural
const CELL = 30; // m
const decoCache = new WeakMap();
function decoFor(map, cx, cy) {
  let c = decoCache.get(map); if (!c) { c = new Map(); decoCache.set(map, c); }
  const key = cx + ',' + cy;
  if (c.has(key)) return c.get(key);
  const out = [];
  const r0 = hash(cx, cy);
  const n = r0 < 0.22 ? 1 : r0 < 0.27 ? 2 : 0;
  for (let i = 0; i < n; i++) {
    const x = (cx + hash(cx, cy, 2 + i)) * CELL, y = (cy + hash(cx, cy, 5 + i)) * CELL;
    // pas de décor sur la piste
    let dmin = Infinity;
    for (const e of map.edges) for (const q of e.pts) { const d = (q[0] - x) ** 2 + (q[1] - y) ** 2; if (d < dmin) dmin = d; }
    if (dmin < 14 * 14) continue;
    const r = hash(cx, cy, 11 + i);
    out.push({ x, y, t: r < 0.5 ? 'rock' : r < 0.8 ? 'tuft' : 'acacia', s: 0.7 + hash(cx, cy, 17 + i) * 0.8, a: hash(cx, cy, 23 + i) * 6.28 });
  }
  c.set(key, out);
  return out;
}

function drawDeco(ctx, d, ppm) {
  const s = d.s * Math.max(1.6, ppm);
  ctx.save(); ctx.translate(0, 0);
  if (d.t === 'rock') {
    const r = Math.max(2, 1.6 * s);
    ctx.fillStyle = 'rgba(70,45,20,0.25)'; ctx.beginPath(); ctx.ellipse(r * 0.4, r * 0.5, r * 1.1, r * 0.7, 0, 0, 6.28); ctx.fill();
    ctx.fillStyle = '#9c7d5a'; ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.75, d.a, 0, 6.28); ctx.fill();
    ctx.fillStyle = 'rgba(255,240,210,0.35)'; ctx.beginPath(); ctx.ellipse(-r * 0.3, -r * 0.25, r * 0.45, r * 0.3, d.a, 0, 6.28); ctx.fill();
  } else if (d.t === 'tuft') {
    const r = Math.max(2.5, 1.9 * s);
    ctx.fillStyle = 'rgba(70,45,20,0.18)'; ctx.beginPath(); ctx.ellipse(r * 0.3, r * 0.4, r, r * 0.6, 0, 0, 6.28); ctx.fill();
    ctx.strokeStyle = '#8a8a4a'; ctx.lineWidth = Math.max(1, r * 0.22); ctx.lineCap = 'round';
    for (let k = 0; k < 7; k++) { const a = d.a + k * 0.9; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); ctx.stroke(); }
  } else {
    const r = Math.max(4, 3.6 * s);
    ctx.fillStyle = 'rgba(60,40,15,0.22)'; ctx.beginPath(); ctx.ellipse(r * 0.5, r * 0.6, r * 1.05, r * 0.8, 0, 0, 6.28); ctx.fill();
    const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
    g.addColorStop(0, '#9aa35c'); g.addColorStop(1, '#5f6b33');
    ctx.fillStyle = g; ctx.beginPath();
    for (let k = 0; k < 9; k++) { const a = d.a + k * 0.698, rr = r * (0.8 + 0.2 * Math.sin(k * 2.3 + d.a)); ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

// ---------------------------------------------------------------- poussière
const dust = { list: [], last: 0, run: null };
function updateDust(run, p, dt) {
  if (dust.run !== run) { dust.list = []; dust.run = run; }
  const v = run.car.v || 0;
  if (v > 2 && dt > 0) {
    const n = Math.min(4, v * dt * 0.9 + (Math.random() < v * dt ? 1 : 0));
    const [dx, dy] = dirVec(p.h);
    for (let i = 0; i < n; i++) {
      const side = Math.random() < 0.5 ? -1 : 1;
      dust.list.push({ x: p.x - dx * 2.2 + dy * side * 0.7, y: p.y - dy * 2.2 - dx * side * 0.7, vx: -dx * v * 0.15 + (Math.random() - 0.5) * 1.5, vy: -dy * v * 0.15 + (Math.random() - 0.5) * 1.5, age: 0, life: 1.4 + Math.random() * 1.2, r0: 0.8 + Math.random() * 0.6 });
    }
  }
  for (const q of dust.list) { q.age += dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= 0.96; q.vy *= 0.96; }
  dust.list = dust.list.filter(q => q.age < q.life).slice(-160);
}

export function lmPosition(map, nodeId, m) {
  const n = map.nodes.get(nodeId);
  const h = map.arrHead.get(nodeId) || 0;
  const [dx, dy] = dirVec(h);
  const side = m.side === 'G' ? -1 : 1;
  // perpendiculaire droite de (dx,dy) = (dy,-dx)
  return { x: n.x + dy * side * m.d - dx * 6, y: n.y - dx * side * m.d - dy * 6 };
}

let lastT = 0;
export function drawTrack(canvas, run, opts = {}) {
  const dpr = window.devicePixelRatio || 1;
  const W = canvas.clientWidth, H = canvas.clientHeight;
  if (!W || !H) return;
  if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const now = performance.now();
  const dt = lastT ? Math.min(0.1, (now - lastT) / 1000) * (run.paused ? 0 : 1) : 0;
  lastT = now;
  const car = run.car, map = run.map;
  const p = car.pos();
  const visible = 230; // mètres visibles devant
  const oy = H * 0.7;
  const ppm = Math.max(0.5, oy / visible);
  updateDust(run, p, dt);

  ctx.save();
  ctx.translate(W / 2, oy);
  ctx.rotate(-p.h * D2R);
  const X = (x) => (x - p.x) * ppm, Y = (y) => -(y - p.y) * ppm;

  // sable ancré au monde
  const pat = ctx.createPattern(sandTile(), 'repeat');
  const tileM = 256 / ppm;
  const ox = -(((p.x % tileM) + tileM) % tileM) * ppm, oyy = (((p.y % tileM) + tileM) % tileM) * ppm;
  pat.setTransform(new DOMMatrix([1, 0, 0, 1, ox, oyy]));
  ctx.fillStyle = pat;
  const R = Math.hypot(W, H) * 1.1;
  ctx.fillRect(-R, -R, 2 * R, 2 * R);

  // grandes ondulations (dunes basses)
  const BIG = 160, span = Math.ceil(R / ppm / BIG) + 1;
  const bx = Math.floor(p.x / BIG), by = Math.floor(p.y / BIG);
  for (let i = -span; i <= span; i++) for (let j = -span; j <= span; j++) {
    const cx = bx + i, cy = by + j;
    const hx = (cx + hash(cx, cy, 31)) * BIG, hy = (cy + hash(cx, cy, 37)) * BIG;
    const r = (60 + hash(cx, cy, 41) * 90) * ppm;
    const sx = X(hx), sy = Y(hy);
    const g = ctx.createRadialGradient(sx - r * 0.25, sy - r * 0.25, 0, sx, sy, r);
    const light = hash(cx, cy, 43) < 0.5;
    g.addColorStop(0, light ? 'rgba(255,236,200,0.16)' : 'rgba(150,100,50,0.09)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(sx - r, sy - r, 2 * r, 2 * r);
  }

  // pistes : accotement, chaussée, bande claire
  const surf = { piste: ['rgba(120,80,40,0.28)', '#c39c64', '#e6cd9c'], goudron: ['rgba(30,30,30,0.35)', '#4f4d4a', '#6a6763'], sable: ['rgba(140,100,55,0.22)', '#d1ad74', '#f0dcb0'] };
  const trace = (e) => { ctx.beginPath(); e.pts.forEach((q, i) => (i ? ctx.lineTo(X(q[0]), Y(q[1])) : ctx.moveTo(X(q[0]), Y(q[1])))); };
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (let pass = 0; pass < 3; pass++) {
    for (const e of map.edges) {
      const col = (surf[e.surface] || surf.piste)[pass];
      ctx.strokeStyle = col;
      ctx.lineWidth = Math.max([15, 9, 4][pass], [13, 8.5, 4.5][pass] * ppm);
      trace(e); ctx.stroke();
    }
  }
  // traces de roues
  ctx.strokeStyle = 'rgba(110,75,35,0.35)'; ctx.lineWidth = Math.max(1, 0.7 * ppm);
  const rut = Math.max(1.6, 2.3 / ppm);
  for (const e of map.edges) {
    if (e.surface === 'goudron') continue;
    for (const off of [-rut, rut]) {
      ctx.beginPath();
      for (let i = 0; i < e.pts.length; i++) {
        const a = e.pts[Math.max(0, i - 1)], b = e.pts[Math.min(e.pts.length - 1, i + 1)];
        const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        const nx = (b[1] - a[1]) / L, ny = -(b[0] - a[0]) / L;
        const x = e.pts[i][0] + nx * off, y = e.pts[i][1] + ny * off;
        i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y));
      }
      ctx.stroke();
    }
  }

  // décor (cailloux, touffes, acacias)
  const cs = Math.ceil(R / ppm / CELL) + 1;
  const gx = Math.floor(p.x / CELL), gy = Math.floor(p.y / CELL);
  for (let i = -cs; i <= cs; i++) for (let j = -cs; j <= cs; j++) {
    for (const d of decoFor(map, gx + i, gy + j)) {
      const sx = X(d.x), sy = Y(d.y);
      if (Math.abs(sx) > R || Math.abs(sy) > R) continue;
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(p.h * D2R); drawDeco(ctx, d, ppm); ctx.restore();
    }
  }

  // poussière soulevée
  for (const q of dust.list) {
    const k = q.age / q.life;
    const r = (q.r0 + k * 3.2) * Math.max(1.8, ppm) * 1.4;
    ctx.fillStyle = `rgba(240,220,180,${(0.38 * (1 - k)).toFixed(3)})`;
    ctx.beginPath(); ctx.arc(X(q.x), Y(q.y), Math.max(1.5, r), 0, 6.283); ctx.fill();
  }

  // aide du mode guidé : bonne sortie à la prochaine case
  const up = car.upcoming();
  if (opts.guided && !run.offRoute && up.dist < 260) {
    const ri = run.R.nodes.indexOf(up.node);
    const good = ri >= 0 ? run.R.edges[ri] : null;
    if (good != null && up.list.some(x => x.edge === good)) drawExit(ctx, map, up.node, good, X, Y, ppm, 'rgba(46,170,80,0.9)', true);
  }
  // sortie choisie par le pilote
  if (up.list.length > 1 && up.dist < 260 && up.idx >= 0) drawExit(ctx, map, up.node, up.list[up.idx].edge, X, Y, ppm, '#ffffff', false);

  // repères
  ctx.font = `600 ${Math.max(11, Math.min(15, 4.2 * ppm))}px Bahnschrift, 'Roboto Condensed', system-ui, sans-serif`;
  for (const [id, n] of map.nodes) {
    for (const m of n.lm || []) {
      const q = lmPosition(map, id, m);
      const sx = X(q.x), sy = Y(q.y);
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(p.h * D2R);
      const sz = Math.max(20, 8 * ppm);
      ctx.fillStyle = 'rgba(60,35,10,0.22)'; ctx.beginPath(); ctx.ellipse(3, sz * 0.42, sz * 0.55, sz * 0.18, 0, 0, 6.28); ctx.fill();
      ctx.save(); ctx.translate(-sz / 2, -sz / 2); ctx.scale(sz / 20, sz / 20);
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,250,235,0.95)'; ctx.stroke(path(m.type));
      ctx.lineWidth = 1.5; ctx.strokeStyle = '#2a1d10'; ctx.stroke(path(m.type));
      ctx.restore();
      ctx.textAlign = 'center';
      const tw = ctx.measureText(m.label).width;
      ctx.fillStyle = 'rgba(255,248,230,0.88)';
      roundRect(ctx, -tw / 2 - 5, sz / 2 + 2, tw + 10, 17, 8); ctx.fill();
      ctx.fillStyle = '#2a1d10'; ctx.fillText(m.label, 0, sz / 2 + 15);
      ctx.restore();
    }
  }
  ctx.restore();

  // voiture (toujours vers le haut) : silhouette de berline vue de dessus
  ctx.save(); ctx.translate(W / 2, oy);
  const cw = Math.max(14, 1.7 * ppm), cl = Math.max(30, 4.4 * ppm);
  drawCar(ctx, cw, cl);
  ctx.restore();

  // brume au-delà de la visibilité + vignette
  const g = ctx.createRadialGradient(W / 2, oy, Math.min(W, H) * 0.42, W / 2, oy, Math.max(W, H) * 0.85);
  g.addColorStop(0, 'rgba(236,214,172,0)'); g.addColorStop(1, 'rgba(236,214,172,0.9)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const v = ctx.createLinearGradient(0, 0, 0, H);
  v.addColorStop(0, 'rgba(255,245,225,0.25)'); v.addColorStop(0.25, 'rgba(255,245,225,0)'); v.addColorStop(1, 'rgba(60,35,10,0.12)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);

  if (opts.mini) return; // mini-carte : ni boussole ni cap
  // boussole
  ctx.save(); ctx.translate(W - 34, 34);
  ctx.fillStyle = 'rgba(20,16,12,0.72)'; ctx.beginPath(); ctx.arc(0, 0, 24, 0, 6.283); ctx.fill();
  ctx.strokeStyle = 'rgba(255,240,210,0.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(0, 0, 21, 0, 6.283); ctx.stroke();
  ctx.rotate(-p.h * D2R);
  ctx.fillStyle = '#e0302a'; ctx.beginPath(); ctx.moveTo(0, -17); ctx.lineTo(5, 0); ctx.lineTo(-5, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e8e0cc'; ctx.beginPath(); ctx.moveTo(0, 17); ctx.lineTo(5, 0); ctx.lineTo(-5, 0); ctx.closePath(); ctx.fill();
  ctx.font = '700 9px system-ui'; ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
  ctx.save(); ctx.translate(0, -27); ctx.rotate(p.h * D2R); ctx.fillText('N', 0, 3); ctx.restore();
  ctx.restore();
  const capTxt = `CAP ${String(Math.round(p.h) % 360).padStart(3, '0')}°`;
  ctx.font = '700 12px system-ui'; ctx.textAlign = 'center';
  const cwid = ctx.measureText(capTxt).width + 14;
  ctx.fillStyle = 'rgba(20,16,12,0.72)'; roundRect(ctx, W - 34 - cwid / 2, 64, cwid, 20, 10); ctx.fill();
  ctx.fillStyle = '#f3e9d0'; ctx.fillText(capTxt, W - 34, 78);
}

function drawCar(ctx, cw, cl) {
  const w = cw, l = cl;
  // ombre portée
  ctx.fillStyle = 'rgba(40,25,8,0.32)'; roundRect(ctx, -w / 2 + 2.5, -l / 2 + 3.5, w, l, w * 0.35); ctx.fill();
  // carrosserie
  const body = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
  body.addColorStop(0, '#c99a00'); body.addColorStop(0.5, '#ffd43a'); body.addColorStop(1, '#c08f00');
  ctx.fillStyle = body; ctx.strokeStyle = '#2a1d02'; ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-w * 0.42, -l / 2 + w * 0.2);
  ctx.quadraticCurveTo(-w * 0.42, -l / 2, -w * 0.15, -l / 2);
  ctx.lineTo(w * 0.15, -l / 2);
  ctx.quadraticCurveTo(w * 0.42, -l / 2, w * 0.42, -l / 2 + w * 0.2);
  ctx.lineTo(w / 2, l / 2 - w * 0.25);
  ctx.quadraticCurveTo(w / 2, l / 2, w * 0.25, l / 2);
  ctx.lineTo(-w * 0.25, l / 2);
  ctx.quadraticCurveTo(-w / 2, l / 2, -w / 2, l / 2 - w * 0.25);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  // pare-brise, toit, lunette
  ctx.fillStyle = '#2a4a63'; roundRect(ctx, -w * 0.36, -l * 0.2, w * 0.72, l * 0.15, 2); ctx.fill();
  ctx.fillStyle = '#ffd84d'; roundRect(ctx, -w * 0.38, -l * 0.05, w * 0.76, l * 0.3, 2.5); ctx.fill();
  ctx.fillStyle = '#2a4a63'; roundRect(ctx, -w * 0.34, l * 0.25, w * 0.68, l * 0.1, 2); ctx.fill();
  // écope de capot et prise d'air de toit (noires, comme sur la R12 de l'équipage)
  ctx.fillStyle = 'rgba(16,14,12,0.9)'; roundRect(ctx, w * 0.02, -l * 0.4, w * 0.24, l * 0.1, 1.5); ctx.fill();
  roundRect(ctx, -w * 0.12, -l * 0.04, w * 0.24, l * 0.07, 1.5); ctx.fill();
  // phares
  ctx.fillStyle = '#fff3b0';
  ctx.beginPath(); ctx.arc(-w * 0.26, -l / 2 + 1.6, Math.max(1.2, w * 0.1), 0, 6.283); ctx.fill();
  ctx.beginPath(); ctx.arc(w * 0.26, -l / 2 + 1.6, Math.max(1.2, w * 0.1), 0, 6.283); ctx.fill();
}

function drawExit(ctx, map, nodeId, edgeId, X, Y, ppm, col, dashed) {
  const n = map.nodes.get(nodeId);
  const e = map.edges[edgeId];
  const fromA = e.a === nodeId;
  const L = Math.min(55, e.len * 0.8);
  ctx.save();
  ctx.strokeStyle = col; ctx.lineWidth = Math.max(3, (dashed ? 2.2 : 1.6) * ppm); ctx.lineCap = 'round';
  ctx.shadowColor = 'rgba(0,0,0,0.25)'; ctx.shadowBlur = 4;
  if (dashed) ctx.setLineDash([3 * ppm, 2.5 * ppm]);
  ctx.beginPath(); ctx.moveTo(X(n.x), Y(n.y));
  let last = null, prev = null;
  for (let s = 4; s <= L; s += 4) { const q = pointAt(e, fromA ? s : e.len - s); prev = last; last = q; ctx.lineTo(X(q.x), Y(q.y)); }
  ctx.stroke(); ctx.setLineDash([]);
  if (last && prev) {
    const ang = Math.atan2(Y(last.y) - Y(prev.y), X(last.x) - X(prev.x));
    const a = Math.max(8, 3.2 * ppm);
    ctx.fillStyle = col; ctx.beginPath();
    ctx.moveTo(X(last.x) + Math.cos(ang) * a, Y(last.y) + Math.sin(ang) * a);
    ctx.lineTo(X(last.x) + Math.cos(ang + 2.4) * a, Y(last.y) + Math.sin(ang + 2.4) * a);
    ctx.lineTo(X(last.x) + Math.cos(ang - 2.4) * a, Y(last.y) + Math.sin(ang - 2.4) * a);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
