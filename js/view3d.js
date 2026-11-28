// Vue 3D « caméra derrière la R12 » : projection en perspective sur un canvas 2D, sans bibliothèque.
// Monde : x vers l'est, y vers le nord, z vers le haut, en mètres. Cap h : 0 = nord, 90 = est.
import { pointAt, dirVec, angDiff } from './world.js';
import { lmPosition } from './trackview.js';

const D2R = Math.PI / 180;
const hash = (x, y, k = 0) => { let h = (x * 374761393 + y * 668265263 + k * 2147483647) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// caméra (lissée) et état d'animation
const cam = { h: null, run: null, t: 0, lastT: 0, prevV: 0, prevH: 0, roll: 0, brake: 0 };
const dust = [];
const NEAR = 0.6, FAR = 900;
const CAM = { back: 9.5, up: 4.3, pitch: 14 * D2R }; // assez haut pour lire les embranchements à 100 m

let soft = null; // pastille floue (poussière)
function softDot() {
  if (soft) return soft;
  soft = document.createElement('canvas'); soft.width = soft.height = 64;
  const g = soft.getContext('2d'), rg = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  rg.addColorStop(0, 'rgba(236,206,160,1)'); rg.addColorStop(.5, 'rgba(220,186,136,.5)'); rg.addColorStop(1, 'rgba(220,186,136,0)');
  g.fillStyle = rg; g.fillRect(0, 0, 64, 64);
  return soft;
}

export function drawTrack3D(canvas, run, opts = {}) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const W = canvas.clientWidth, H = canvas.clientHeight;
  if (!W || !H) return;
  if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const now = performance.now();
  const dt = cam.lastT ? Math.min(0.1, (now - cam.lastT) / 1000) * (run.paused ? 0 : 1) : 0;
  cam.lastT = now; cam.t += dt;
  const car = run.car, map = run.map, p = car.pos();
  if (cam.run !== run) { cam.run = run; cam.h = p.h; cam.prevH = p.h; dust.length = 0; }
  // caméra : suit le cap avec un léger retard (les virages se sentent)
  const dh = angDiff(p.h, cam.h);
  cam.h = (cam.h + dh * (1 - Math.exp(-dt * 3.2)) + 360) % 360;
  const turnRate = dt > 0 ? angDiff(p.h, cam.prevH) / dt : 0; cam.prevH = p.h;
  cam.roll += (clamp(-turnRate * 0.004, -0.06, 0.06) - cam.roll) * Math.min(1, dt * 5);
  const v = car.v || 0;
  cam.brake += ((v < cam.prevV - 0.02 || car.target === 0) && v > 0.3 ? 1 : -1) * dt * 6; cam.brake = clamp(cam.brake, 0, 1); cam.prevV = v;

  const [fx, fy] = dirVec(cam.h), rx = fy, ry = -fx;
  const bob = v > 1 ? Math.sin(cam.t * 11) * 0.025 * Math.min(1, v / 12) : 0;
  const Cx = p.x - fx * CAM.back, Cy = p.y - fy * CAM.back, Cz = CAM.up + bob;
  const ca = Math.cos(CAM.pitch), sa = Math.sin(CAM.pitch);
  const F = H * 0.95, cx = W / 2, cy = H * 0.5;
  const horizon = cy - F * Math.tan(CAM.pitch);
  // monde → caméra [x droite, y haut, z profondeur]
  const toCam = (x, y, z = 0) => { const dx = x - Cx, dy = y - Cy, dz = z - Cz; const fw = dx * fx + dy * fy; return [dx * rx + dy * ry, fw * sa + dz * ca, fw * ca - dz * sa]; };
  const proj = (c) => [cx + c[0] / c[2] * F, cy - c[1] / c[2] * F];

  ctx.save();
  // léger roulis de la caméra dans les virages
  ctx.translate(cx, cy); ctx.rotate(cam.roll); ctx.translate(-cx, -cy);

  // ---- ciel
  const sky = ctx.createLinearGradient(0, -H * 0.1, 0, horizon);
  sky.addColorStop(0, '#4f74a3'); sky.addColorStop(0.55, '#b9b6a8'); sky.addColorStop(0.85, '#f0c98f'); sky.addColorStop(1, '#fbe2b5');
  ctx.fillStyle = sky; ctx.fillRect(-W * 0.2, -H * 0.2, W * 1.4, horizon + H * 0.2 + 2);
  // soleil bas à l'ouest-sud-ouest
  const sRel = angDiff(248, cam.h);
  if (Math.abs(sRel) < 80) {
    const sx = cx + Math.tan(sRel * D2R) * F, sy = horizon - F * Math.tan(7 * D2R);
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, H * 0.55);
    g.addColorStop(0, 'rgba(255,246,214,.95)'); g.addColorStop(0.06, 'rgba(255,226,150,.75)'); g.addColorStop(0.3, 'rgba(255,190,100,.22)'); g.addColorStop(1, 'rgba(255,170,80,0)');
    ctx.fillStyle = g; ctx.fillRect(sx - H * 0.6, sy - H * 0.6, H * 1.2, H * 1.2);
  }
  // dunes lointaines : silhouettes fixées au monde (elles tournent avec le cap)
  const ridge = (az, k) => { const a = az * D2R; return k === 0 ? 0.045 + 0.02 * Math.sin(3 * a + 1) + 0.012 * Math.sin(7 * a + 2) + 0.006 * Math.sin(17 * a) : 0.022 + 0.014 * Math.sin(5 * a + 4) + 0.008 * Math.sin(11 * a + 1) + 0.004 * Math.sin(23 * a + 3); };
  for (const [k, col] of [[0, '#d9a874'], [1, '#c98f58']]) {
    ctx.beginPath(); ctx.moveTo(-W * 0.2, horizon + 1);
    for (let x = -W * 0.2; x <= W * 1.2; x += 6) { const az = cam.h + Math.atan((x - cx) / F) / D2R; ctx.lineTo(x, horizon - ridge(az, k) * H); }
    ctx.lineTo(W * 1.2, horizon + 1); ctx.closePath();
    const g = ctx.createLinearGradient(0, horizon - H * 0.08, 0, horizon); g.addColorStop(0, col); g.addColorStop(1, '#efd3a2');
    ctx.fillStyle = g; ctx.fill();
  }

  // ---- sol
  const ground = ctx.createLinearGradient(0, horizon, 0, H * 1.1);
  ground.addColorStop(0, '#f1d6a6'); ground.addColorStop(0.18, '#e2bb82'); ground.addColorStop(1, '#c08a50');
  ctx.fillStyle = ground; ctx.fillRect(-W * 0.2, horizon, W * 1.4, H * 1.2);
  // grandes ondulations claires et sombres (ancrées au monde)
  const BIG = 70, gx0 = Math.floor(p.x / BIG), gy0 = Math.floor(p.y / BIG);
  for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) {
    const ci = gx0 + i, cj = gy0 + j;
    const wx = (ci + hash(ci, cj, 31)) * BIG, wy = (cj + hash(ci, cj, 37)) * BIG;
    const c = toCam(wx, wy, 0); if (c[2] < 4 || c[2] > 420) continue;
    const r = 18 + hash(ci, cj, 41) * 26;
    const [sx, sy] = proj(c);
    const rxp = r / c[2] * F, ryp = Math.max(1, rxp * (Cz / c[2] + Math.tan(CAM.pitch)));
    ctx.fillStyle = hash(ci, cj, 43) < 0.5 ? `rgba(255,240,210,${(0.18 * (1 - c[2] / 420)).toFixed(3)})` : `rgba(140,90,40,${(0.12 * (1 - c[2] / 420)).toFixed(3)})`;
    ctx.beginPath(); ctx.ellipse(sx, sy, rxp, ryp, 0, 0, 6.283); ctx.fill();
  }
  // petits cailloux proches : ils défilent et donnent la vitesse
  const PC = 4, px0 = Math.floor(p.x / PC), py0 = Math.floor(p.y / PC);
  for (let i = -16; i <= 16; i++) for (let j = -16; j <= 16; j++) {
    const ci = px0 + i, cj = py0 + j;
    if (hash(ci, cj, 3) > 0.45) continue;
    const c = toCam((ci + hash(ci, cj, 5)) * PC, (cj + hash(ci, cj, 7)) * PC, 0);
    if (c[2] < NEAR + 0.5 || c[2] > 60) continue;
    const [sx, sy] = proj(c); const s = F / c[2];
    const r = (0.08 + hash(ci, cj, 9) * 0.16) * s;
    ctx.fillStyle = hash(ci, cj, 11) < 0.5 ? 'rgba(120,80,40,.45)' : 'rgba(255,245,225,.5)';
    ctx.beginPath(); ctx.ellipse(sx, sy, Math.max(0.6, r), Math.max(0.4, r * 0.45), 0, 0, 6.283); ctx.fill();
  }

  // brume au ras de l'horizon (sur le sol, sous les pistes : elles restent lisibles)
  const haze = ctx.createLinearGradient(0, horizon - 2, 0, horizon + H * 0.06);
  haze.addColorStop(0, 'rgba(250,228,188,.9)'); haze.addColorStop(1, 'rgba(250,228,188,0)');
  ctx.fillStyle = haze; ctx.fillRect(-W * 0.2, horizon - 2, W * 1.4, H * 0.06 + 2);

  // ---- pistes : rubans projetés, coupés au plan proche
  const clipNear = (poly) => {
    const out = [];
    for (let k = 0; k < poly.length; k++) {
      const a = poly[k], b = poly[(k + 1) % poly.length];
      const ina = a[2] >= NEAR, inb = b[2] >= NEAR;
      if (ina) out.push(a);
      if (ina !== inb) { const t = (NEAR - a[2]) / (b[2] - a[2]); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, NEAR]); }
    }
    return out;
  };
  const normals = (pts) => pts.map((q, k) => {
    const a = pts[Math.max(0, k - 1)], b = pts[Math.min(pts.length - 1, k + 1)];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [(b[1] - a[1]) / L, -(b[0] - a[0]) / L];
  });
  const ribbon = (pts, nrm, half, z = 0, off = 0) => {
    ctx.beginPath();
    for (let k = 0; k < pts.length - 1; k++) {
      const A = pts[k], B = pts[k + 1], na = nrm[k], nb = nrm[k + 1];
      const quad = [toCam(A[0] + na[0] * (off - half), A[1] + na[1] * (off - half), z), toCam(A[0] + na[0] * (off + half), A[1] + na[1] * (off + half), z),
        toCam(B[0] + nb[0] * (off + half), B[1] + nb[1] * (off + half), z), toCam(B[0] + nb[0] * (off - half), B[1] + nb[1] * (off - half), z)];
      if (quad.every(c => c[2] < NEAR) || quad.every(c => c[2] > FAR)) continue;
      const poly = clipNear(quad); if (poly.length < 3) continue;
      poly.forEach((c, n) => { const [sx, sy] = proj(c); n ? ctx.lineTo(sx, sy) : ctx.moveTo(sx, sy); });
      ctx.closePath();
    }
  };
  const SURF = { piste: ['#b88c55', '#d6b07a', '#e6c999'], goudron: ['#6d6760', '#55524e', '#605c57'], sable: ['#cfaa72', '#e3c592', '#f0dcb4'] };
  const edges = map.edges.map(e => ({ e, n: normals(e.pts) }));
  for (const [k, half] of [[0, 4.3], [1, 2.9], [2, 1.1]]) for (const { e, n } of edges) { ctx.fillStyle = (SURF[e.surface] || SURF.piste)[k]; ribbon(e.pts, n, half); ctx.fill(); }
  // ornières
  ctx.fillStyle = 'rgba(110,72,34,.32)';
  for (const { e, n } of edges) if (e.surface !== 'goudron') for (const off of [-0.85, 0.85]) { ribbon(e.pts, n, 0.16, 0, off); ctx.fill(); }

  // aide guidée et sortie choisie : flèches au sol
  const up = car.upcoming();
  const exitArrow = (nodeId, edgeId, col) => {
    const e = map.edges[edgeId]; if (!e) return;
    const fromA = e.a === nodeId, L = Math.min(45, e.len * 0.8), pts = [];
    for (let s = 3; s <= L; s += 3) { const q = pointAt(e, fromA ? s : e.len - s); pts.push([q.x, q.y]); }
    if (pts.length < 2) return;
    const nrm = normals(pts);
    ctx.fillStyle = col; ribbon(pts.slice(0, -1), nrm.slice(0, -1), 0.9, 0.03); ctx.fill();
    const a = pts[pts.length - 2], b = pts[pts.length - 1], nb = nrm[nrm.length - 1];
    const d = [b[0] - a[0], b[1] - a[1]], L2 = Math.hypot(d[0], d[1]) || 1, u = [d[0] / L2, d[1] / L2];
    const tri = [toCam(a[0] + nb[0] * 2.6, a[1] + nb[1] * 2.6, 0.03), toCam(a[0] - nb[0] * 2.6, a[1] - nb[1] * 2.6, 0.03), toCam(b[0] + u[0] * 4.5, b[1] + u[1] * 4.5, 0.03)];
    const poly = clipNear(tri);
    if (poly.length >= 3) { ctx.beginPath(); poly.forEach((c, n) => { const [sx, sy] = proj(c); n ? ctx.lineTo(sx, sy) : ctx.moveTo(sx, sy); }); ctx.closePath(); ctx.fill(); }
    // panneau-flèche debout au-dessus de la sortie : lisible de loin, il pointe vers la branche
    const n0 = map.nodes.get(nodeId), q1 = pointAt(e, fromA ? 14 : e.len - 14);
    const c0 = toCam(n0.x, n0.y, 2.4), c1 = toCam(q1.x, q1.y, 2.4);
    if (c0[2] < NEAR + 1 || c1[2] < NEAR + 1) return;
    const [x0, y0] = proj(c0), [x1, y1] = proj(c1);
    const ang = Math.atan2((y1 - y0) * 0.35, x1 - x0); // surtout horizontal : gauche, droite ou tout droit
    const size = clamp(4.2 * F / c1[2], 28, 72);
    ctx.save(); ctx.translate(x1, y1);
    ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(-1, 0, 2, Math.min(size * 1.2, 2.4 * F / c1[2]));
    ctx.rotate(Math.abs(x1 - x0) < size * 0.25 ? -Math.PI / 2 : ang);
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.moveTo(size * 0.55, 0); ctx.lineTo(0, -size * 0.42); ctx.lineTo(0, -size * 0.16); ctx.lineTo(-size * 0.5, -size * 0.16); ctx.lineTo(-size * 0.5, size * 0.16); ctx.lineTo(0, size * 0.16); ctx.lineTo(0, size * 0.42); ctx.closePath();
    ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 6; ctx.fill(); ctx.shadowBlur = 0;
    ctx.lineJoin = 'round'; ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(20,14,8,.6)'; ctx.stroke();
    ctx.restore();
  };
  if (up.list.length > 1 && up.dist < 260 && up.idx >= 0) exitArrow(up.node, up.list[up.idx].edge, 'rgba(255,255,255,.9)');
  if (opts.guided && !run.offRoute && up.dist < 260) {
    const ri = run.R.nodes.indexOf(up.node), good = ri >= 0 ? run.R.edges[ri] : null;
    if (good != null && up.list.some(x => x.edge === good)) exitArrow(up.node, good, 'rgba(40,170,80,.92)');
  }

  // ---- objets : décor et repères, triés du plus loin au plus proche
  const items = [];
  const CELL = 30, cs = 14, gx = Math.floor(p.x / CELL), gy = Math.floor(p.y / CELL);
  for (let i = -cs; i <= cs; i++) for (let j = -cs; j <= cs; j++) {
    const ci = gx + i, cj = gy + j, r0 = hash(ci, cj);
    const nObj = r0 < 0.3 ? 1 : r0 < 0.36 ? 2 : 0;
    for (let k = 0; k < nObj; k++) {
      const x = (ci + hash(ci, cj, 2 + k)) * CELL, y = (cj + hash(ci, cj, 5 + k)) * CELL;
      const c = toCam(x, y); if (c[2] < 2 || c[2] > 420) continue;
      if (nearTrack(map, x, y, 9)) continue;
      const r = hash(ci, cj, 11 + k);
      items.push({ c, t: r < 0.45 ? 'rock' : r < 0.75 ? 'tuft' : 'acacia', s: 0.7 + hash(ci, cj, 17 + k) * 0.7, seed: r });
    }
  }
  for (const [id, n] of map.nodes) for (const m of n.lm || []) {
    const q = m.type === 'arche' ? { x: n.x, y: n.y } : lmPosition(map, id, m);
    const c = toCam(q.x, q.y); if (c[2] < 1.5 || c[2] > FAR) continue;
    items.push({ c, t: m.type, lm: m, s: 1 });
  }
  items.sort((a, b) => b.c[2] - a.c[2]);
  const carC = toCam(p.x, p.y, 0);
  let carDrawn = false;
  for (const it of items) {
    if (!carDrawn && it.c[2] < carC[2]) { drawCar(); carDrawn = true; }
    const [sx, sy] = proj(it.c), s = F / it.c[2];
    const fog = clamp((it.c[2] - 140) / 420, 0, 0.85);
    ctx.globalAlpha = 1 - fog;
    drawObject(ctx, it, sx, sy, s, cam.t);
    if (it.lm && it.c[2] < 300) label(ctx, it.lm.label, sx, sy - objHeight(it.t) * s - 8, it.c[2]);
    ctx.globalAlpha = 1;
  }
  if (!carDrawn) drawCar();

  // ---- la R12, vue de l'arrière
  function drawCar() {
    const [sx, sy] = proj(carC), s = F / carC[2];
    const yaw = angDiff(p.h, cam.h) * D2R;
    // ombre
    ctx.fillStyle = 'rgba(70,40,12,.38)'; ctx.beginPath(); ctx.ellipse(sx, sy + 0.02 * s, 1.15 * s, 0.32 * s, 0, 0, 6.283); ctx.fill();
    ctx.save(); ctx.translate(sx, sy);
    ctx.rotate(cam.roll * -1.5);
    const bodyBob = v > 1 ? Math.sin(cam.t * 17) * 0.012 * s : 0;
    ctx.translate(0, bodyBob);
    r12Rear(ctx, s, yaw, cam.brake, v);
    ctx.restore();
    drawDust(); // la poussière est entre la caméra et la voiture
  }
  // ---- poussière
  if (v > 2 && dt > 0) {
    const [pdx, pdy] = dirVec(p.h), prx = pdy, pry = -pdx;
    const n = Math.min(3, v * dt * 1.2 + (Math.random() < v * dt ? 1 : 0));
    for (let k = 0; k < n; k++) {
      const side = Math.random() < 0.5 ? -0.7 : 0.7;
      dust.push({ x: p.x - pdx * 2.1 + prx * side, y: p.y - pdy * 2.1 + pry * side, z: 0.25, vx: -pdx * v * 0.18 + (Math.random() - 0.5) * 1.2, vy: -pdy * v * 0.18 + (Math.random() - 0.5) * 1.2, vz: 0.5 + Math.random() * 0.8, age: 0, life: 1.6 + Math.random() * 1.2, r: 0.5 + Math.random() * 0.4 });
    }
  }
  for (const d of dust) { d.age += dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; d.vx *= 0.97; d.vy *= 0.97; d.vz *= 0.95; }
  for (let k = dust.length - 1; k >= 0; k--) if (dust[k].age > dust[k].life) dust.splice(k, 1);
  if (dust.length > 180) dust.splice(0, dust.length - 180);
  function drawDust() {
    const img = softDot();
    for (const d of dust) {
      const c = toCam(d.x, d.y, d.z); if (c[2] < NEAR + 0.3) continue;
      const [sx, sy] = proj(c), t = d.age / d.life, r = (d.r + t * 2.6) * F / c[2];
      ctx.globalAlpha = 0.42 * (1 - t) * Math.min(1, t * 6 + 0.2);
      ctx.drawImage(img, sx - r, sy - r, r * 2, r * 2);
    }
    ctx.globalAlpha = 1;
  }
  ctx.restore();

  // ---- vignette et boussole
  const vg = ctx.createRadialGradient(cx, H * 0.55, Math.min(W, H) * 0.45, cx, H * 0.55, Math.max(W, H) * 0.8);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(40,20,5,.35)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  compass(ctx, W, p.h);
}

/** Vrai si (x, y) est à moins de d mètres d'une piste (pour ne pas planter d'acacia dessus). */
const nearCache = new WeakMap();
function nearTrack(map, x, y, d) {
  let c = nearCache.get(map); if (!c) { c = new Map(); nearCache.set(map, c); }
  const key = Math.round(x) + ',' + Math.round(y);
  if (c.has(key)) return c.get(key);
  let hit = false;
  for (const e of map.edges) {
    for (let k = 0; k < e.pts.length - 1 && !hit; k++) {
      const a = e.pts[k], b = e.pts[k + 1], abx = b[0] - a[0], aby = b[1] - a[1];
      const t = clamp(((x - a[0]) * abx + (y - a[1]) * aby) / (abx * abx + aby * aby || 1), 0, 1);
      if (Math.hypot(a[0] + abx * t - x, a[1] + aby * t - y) < d) hit = true;
    }
    if (hit) break;
  }
  c.set(key, hit);
  return hit;
}

// ---------------------------------------------------------------- objets en relief (dessinés au pied, y vers le haut)
const objHeight = (t) => ({ acacia: 4, arbre: 6.5, palmier: 8, panneau: 2.6, muret: 1.1, puits: 2.2, ruine: 3, borne: 1, cairn: 1.4, pylone: 16, antenne: 22, village: 5, mosquee: 13, gue: 0.5, oued: 0.5, drapeau: 4.5, arche: 6 }[t] || 2);

function drawObject(ctx, it, x, y, s, t) {
  const S = it.s || 1;
  const shadow = (w) => { ctx.fillStyle = 'rgba(80,45,15,.28)'; ctx.beginPath(); ctx.ellipse(x + w * 0.25 * s, y, w * s, w * 0.28 * s, 0, 0, 6.283); ctx.fill(); };
  const box = (x0, w, h, front, top, side) => { // boîte simple : face avant + dessus
    ctx.fillStyle = front; ctx.fillRect(x + (x0 - w / 2) * s, y - h * s, w * s, h * s);
    if (top) { ctx.fillStyle = top; ctx.fillRect(x + (x0 - w / 2) * s, y - h * s - 0.18 * s, w * s, 0.18 * s); }
    if (side) { ctx.fillStyle = side; ctx.fillRect(x + (x0 + w / 2) * s - 0.12 * w * s, y - h * s, 0.12 * w * s, h * s); }
  };
  switch (it.t) {
    case 'rock': {
      const r = 0.55 * S * s;
      ctx.fillStyle = 'rgba(80,45,15,.25)'; ctx.beginPath(); ctx.ellipse(x + r * 0.3, y, r * 1.2, r * 0.3, 0, 0, 6.283); ctx.fill();
      ctx.fillStyle = '#9b7b57'; ctx.beginPath(); ctx.ellipse(x, y - r * 0.4, r, r * 0.55, 0, Math.PI, 0); ctx.lineTo(x + r, y); ctx.lineTo(x - r, y); ctx.fill();
      ctx.fillStyle = 'rgba(255,240,210,.35)'; ctx.beginPath(); ctx.ellipse(x - r * 0.3, y - r * 0.65, r * 0.4, r * 0.18, 0, 0, 6.283); ctx.fill();
      break;
    }
    case 'tuft': {
      ctx.strokeStyle = '#8b8a4c'; ctx.lineWidth = Math.max(1, 0.06 * s); ctx.lineCap = 'round';
      for (let k = -3; k <= 3; k++) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + k * 0.12 * S * s, y - (0.45 - Math.abs(k) * 0.05) * S * s); ctx.stroke(); }
      break;
    }
    case 'acacia': case 'arbre': {
      const big = it.t === 'arbre', h = (big ? 6.5 : 3.6) * S, w = (big ? 3.4 : 3.2) * S;
      shadow(w * 0.8);
      ctx.strokeStyle = '#5a3c22'; ctx.lineWidth = Math.max(1.2, (big ? 0.45 : 0.25) * s); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 0.3 * s, y - h * 0.5 * s, x + 0.1 * s, y - h * 0.78 * s); ctx.stroke();
      if (!big) { ctx.beginPath(); ctx.moveTo(x + 0.15 * s, y - h * 0.45 * s); ctx.lineTo(x - w * 0.35 * s, y - h * 0.8 * s); ctx.stroke(); }
      const g = ctx.createLinearGradient(0, y - h * s, 0, y - h * 0.7 * s);
      g.addColorStop(0, big ? '#7e8e45' : '#8d9a52'); g.addColorStop(1, big ? '#4e5c26' : '#5d6a30');
      ctx.fillStyle = g; ctx.beginPath();
      if (big) ctx.ellipse(x + 0.1 * s, y - h * 0.82 * s, w * s, w * 0.72 * s, 0, 0, 6.283);
      else ctx.ellipse(x, y - h * 0.86 * s, w * s, w * 0.24 * s, 0, 0, 6.283); // parasol d'acacia
      ctx.fill();
      break;
    }
    case 'palmier': {
      const h = 8;
      shadow(1.6);
      ctx.strokeStyle = '#7a5532'; ctx.lineWidth = Math.max(1.2, 0.35 * s); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 0.8 * s, y - h * 0.5 * s, x + 0.5 * s, y - h * s); ctx.stroke();
      const sway = Math.sin(t * 1.3 + x) * 0.15;
      ctx.strokeStyle = '#4f7a2c'; ctx.lineWidth = Math.max(1, 0.28 * s);
      for (let k = 0; k < 7; k++) { const a = -Math.PI / 2 + (k - 3) * 0.5 + sway; ctx.beginPath(); ctx.moveTo(x + 0.5 * s, y - h * s); ctx.quadraticCurveTo(x + 0.5 * s + Math.cos(a) * 1.6 * s, y - h * s + Math.sin(a) * 1.2 * s - 0.6 * s, x + 0.5 * s + Math.cos(a) * 3 * s, y - h * s + Math.abs(Math.cos(a)) * 1.4 * s); ctx.stroke(); }
      break;
    }
    case 'panneau': {
      shadow(0.6);
      ctx.fillStyle = '#6b6b6b'; ctx.fillRect(x - 0.05 * s, y - 2.6 * s, 0.1 * s, 2.6 * s);
      ctx.fillStyle = '#fff'; ctx.strokeStyle = '#d92b22'; ctx.lineWidth = Math.max(1, 0.1 * s);
      ctx.fillRect(x - 0.7 * s, y - 2.7 * s, 1.4 * s, 0.9 * s); ctx.strokeRect(x - 0.7 * s, y - 2.7 * s, 1.4 * s, 0.9 * s);
      break;
    }
    case 'muret': {
      shadow(2.8);
      box(0, 5.5, 1.0, '#b08d68', '#c9a57d');
      ctx.strokeStyle = 'rgba(80,55,30,.4)'; ctx.lineWidth = 1;
      for (let k = 1; k < 3; k++) { ctx.beginPath(); ctx.moveTo(x - 2.75 * s, y - k * 0.33 * s); ctx.lineTo(x + 2.75 * s, y - k * 0.33 * s); ctx.stroke(); }
      break;
    }
    case 'puits': {
      shadow(1.2);
      ctx.fillStyle = '#a7896a'; ctx.fillRect(x - 0.9 * s, y - 0.9 * s, 1.8 * s, 0.9 * s);
      ctx.fillStyle = '#c4a47f'; ctx.beginPath(); ctx.ellipse(x, y - 0.9 * s, 0.9 * s, 0.25 * s, 0, 0, 6.283); ctx.fill();
      ctx.strokeStyle = '#5a3c22'; ctx.lineWidth = Math.max(1, 0.1 * s);
      ctx.beginPath(); ctx.moveTo(x - 0.8 * s, y - 0.9 * s); ctx.lineTo(x - 0.8 * s, y - 2.2 * s); ctx.lineTo(x + 0.8 * s, y - 2.2 * s); ctx.lineTo(x + 0.8 * s, y - 0.9 * s); ctx.stroke();
      break;
    }
    case 'ruine': {
      shadow(2.5);
      ctx.fillStyle = '#b89a76'; ctx.beginPath(); ctx.moveTo(x - 2.5 * s, y); ctx.lineTo(x - 2.5 * s, y - 2.8 * s); ctx.lineTo(x - 1.6 * s, y - 2.2 * s); ctx.lineTo(x - 0.6 * s, y - 3 * s); ctx.lineTo(x + 0.4 * s, y - 1.5 * s); ctx.lineTo(x + 1.5 * s, y - 1.9 * s); ctx.lineTo(x + 2.5 * s, y - 0.8 * s); ctx.lineTo(x + 2.5 * s, y); ctx.fill();
      ctx.fillStyle = 'rgba(60,40,20,.5)'; ctx.fillRect(x - 1.8 * s, y - 1.6 * s, 0.6 * s, 0.8 * s);
      break;
    }
    case 'borne': {
      ctx.fillStyle = '#f4f1ea'; ctx.beginPath(); ctx.moveTo(x - 0.25 * s, y); ctx.lineTo(x - 0.25 * s, y - 0.75 * s); ctx.quadraticCurveTo(x, y - 1.05 * s, x + 0.25 * s, y - 0.75 * s); ctx.lineTo(x + 0.25 * s, y); ctx.fill();
      ctx.fillStyle = '#d92b22'; ctx.fillRect(x - 0.25 * s, y - 0.95 * s, 0.5 * s, 0.22 * s);
      break;
    }
    case 'cairn': {
      shadow(0.7);
      ['#8f7457', '#a3876a', '#8a6f52', '#ab9070'].forEach((c, k) => { ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(x + (k % 2 ? 0.06 : -0.05) * s, y - (0.18 + k * 0.32) * s, (0.6 - k * 0.11) * s, 0.2 * s, 0, 0, 6.283); ctx.fill(); });
      break;
    }
    case 'pylone': case 'antenne': {
      const h = it.t === 'pylone' ? 16 : 22, w = it.t === 'pylone' ? 2.2 : 0.4;
      ctx.strokeStyle = '#6d6d6d'; ctx.lineWidth = Math.max(1, 0.12 * s);
      ctx.beginPath(); ctx.moveTo(x - w * s, y); ctx.lineTo(x, y - h * s); ctx.lineTo(x + w * s, y); ctx.stroke();
      for (let k = 1; k < 6; k++) { const yy = y - h * k / 6 * s, ww = w * (1 - k / 6) * s; ctx.beginPath(); ctx.moveTo(x - ww, yy); ctx.lineTo(x + ww, yy); ctx.stroke(); }
      if (it.t === 'antenne') { ctx.fillStyle = Math.sin(t * 3) > 0 ? '#ff3b2b' : '#7a1d16'; ctx.beginPath(); ctx.arc(x, y - h * s, Math.max(1.5, 0.3 * s), 0, 6.283); ctx.fill(); }
      break;
    }
    case 'village': case 'mosquee': {
      shadow(5);
      const ochre = ['#c89a6a', '#b8875a', '#d3a877'];
      box(-3.2, 3.8, 3.2, ochre[0], '#ddb98a'); box(1.2, 4.6, 4.2, ochre[1], '#d0a473'); box(4.6, 2.6, 2.6, ochre[2], '#e3c094');
      ctx.fillStyle = 'rgba(50,30,15,.55)'; ctx.fillRect(x + 0.6 * s, y - 1.8 * s, 0.9 * s, 1.8 * s); ctx.fillRect(x - 3.6 * s, y - 2.4 * s, 0.6 * s, 0.6 * s);
      if (it.t === 'mosquee') { box(-6, 1.6, 12.5, '#d8b385', '#e9c99b'); ctx.fillStyle = '#e9c99b'; ctx.beginPath(); ctx.moveTo(x - 6.8 * s, y - 12.7 * s); ctx.lineTo(x - 6 * s, y - 13.8 * s); ctx.lineTo(x - 5.2 * s, y - 12.7 * s); ctx.fill(); }
      break;
    }
    case 'gue': case 'oued': {
      const water = it.t === 'gue';
      ctx.fillStyle = water ? 'rgba(90,140,170,.75)' : 'rgba(150,110,70,.45)';
      ctx.beginPath(); ctx.ellipse(x, y, 5 * s, 0.7 * s, 0, 0, 6.283); ctx.fill();
      if (water) { ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(x + Math.sin(t * 2) * 0.5 * s, y, 3 * s, 0.35 * s, 0, 0, Math.PI); ctx.stroke(); }
      break;
    }
    case 'drapeau': {
      ctx.fillStyle = '#d8d8d8'; ctx.fillRect(x - 0.04 * s, y - 4.5 * s, 0.08 * s, 4.5 * s);
      ctx.fillStyle = '#d92b22'; ctx.beginPath(); ctx.moveTo(x, y - 4.5 * s);
      for (let k = 0; k <= 6; k++) ctx.lineTo(x + k * 0.25 * s, y - (4.5 - Math.sin(t * 6 + k) * 0.08) * s);
      for (let k = 6; k >= 0; k--) ctx.lineTo(x + k * 0.25 * s, y - (3.6 - Math.sin(t * 6 + k) * 0.08) * s);
      ctx.fill();
      break;
    }
    case 'arche': {
      ctx.fillStyle = '#c9a57d';
      ctx.fillRect(x - 5 * s, y - 6 * s, 1.1 * s, 6 * s); ctx.fillRect(x + 3.9 * s, y - 6 * s, 1.1 * s, 6 * s);
      ctx.lineWidth = Math.max(2, 1 * s); ctx.strokeStyle = '#c9a57d'; ctx.beginPath(); ctx.arc(x, y - 5.4 * s, 4.45 * s, Math.PI, 0); ctx.stroke();
      ctx.fillStyle = '#f4c20d'; ctx.fillRect(x - 2.6 * s, y - 10.6 * s, 5.2 * s, 1 * s);
      ctx.fillStyle = '#111'; ctx.font = `700 ${Math.max(6, 0.7 * s)}px Bahnschrift, sans-serif`; ctx.textAlign = 'center'; ctx.fillText('ARRIVÉE', x, y - 9.85 * s);
      break;
    }
    default: shadow(0.6); ctx.fillStyle = '#9a7c5a'; ctx.fillRect(x - 0.4 * s, y - 1.2 * s, 0.8 * s, 1.2 * s);
  }
}

function label(ctx, text, x, y, z) {
  const fs = clamp(16 - z / 30, 10, 15);
  ctx.font = `700 ${fs}px Bahnschrift, 'Roboto Condensed', system-ui, sans-serif`;
  const w = ctx.measureText(text).width + 12;
  ctx.globalAlpha = clamp(1.4 - z / 260, 0.35, 1);
  ctx.fillStyle = 'rgba(20,14,8,.72)'; ctx.beginPath(); ctx.roundRect(x - w / 2, y - fs - 6, w, fs + 8, 6); ctx.fill();
  ctx.fillStyle = '#fff3d6'; ctx.textAlign = 'center'; ctx.fillText(text, x, y - 5);
  ctx.globalAlpha = 1;
}

/** La Renault 12 break de l'équipage vue de l'arrière : jaune, bas rouge, écope noire, plaque 134. s = pixels par mètre. */
function r12Rear(ctx, s, yaw, brake, v) {
  const m = (u) => u * s;
  // flanc visible quand la voiture tourne par rapport à la caméra
  const side = Math.sin(yaw) * 4.3 * 0.55; // longueur apparente du flanc (m)
  if (Math.abs(side) > 0.05) {
    const dir = Math.sign(side), x0 = dir * 0.82, x1 = x0 + side;
    ctx.fillStyle = '#c9201a'; ctx.beginPath(); ctx.moveTo(m(x0), -m(0.25)); ctx.lineTo(m(x1), -m(0.3)); ctx.lineTo(m(x1), -m(0.62)); ctx.lineTo(m(x0), -m(0.6)); ctx.fill();
    ctx.fillStyle = '#e6b40a'; ctx.beginPath(); ctx.moveTo(m(x0), -m(0.6)); ctx.lineTo(m(x1), -m(0.62)); ctx.lineTo(m(x1 - dir * 0.08), -m(1.33)); ctx.lineTo(m(x0 - dir * 0.04), -m(1.38)); ctx.fill();
    ctx.fillStyle = '#20262c'; ctx.beginPath(); ctx.moveTo(m(x0 + side * 0.1), -m(0.98)); ctx.lineTo(m(x1 - side * 0.08), -m(0.98)); ctx.lineTo(m(x1 - side * 0.12), -m(1.28)); ctx.lineTo(m(x0 + side * 0.1), -m(1.3)); ctx.fill();
    ctx.fillStyle = '#111'; ctx.beginPath(); ctx.ellipse(m(x0 + side * 0.25), -m(0.27), m(Math.abs(side) * 0.1 + 0.05), m(0.29), 0, 0, 6.283); ctx.fill();
  }
  // pneus
  ctx.fillStyle = '#121110';
  ctx.beginPath(); ctx.roundRect(-m(0.84), -m(0.56), m(0.26), m(0.56), m(0.06)); ctx.fill();
  ctx.beginPath(); ctx.roundRect(m(0.58), -m(0.56), m(0.26), m(0.56), m(0.06)); ctx.fill();
  // bas de caisse rouge
  const red = ctx.createLinearGradient(0, -m(0.62), 0, -m(0.2)); red.addColorStop(0, '#ef3a2e'); red.addColorStop(1, '#a3160f');
  ctx.fillStyle = red; ctx.beginPath(); ctx.roundRect(-m(0.82), -m(0.62), m(1.64), m(0.4), m(0.06)); ctx.fill();
  // haut jaune (léger rétrécissement vers le toit)
  const yel = ctx.createLinearGradient(-m(0.8), 0, m(0.8), 0); yel.addColorStop(0, '#d9a600'); yel.addColorStop(0.5, '#ffd43a'); yel.addColorStop(1, '#d19e00');
  ctx.fillStyle = yel; ctx.beginPath(); ctx.moveTo(-m(0.82), -m(0.6)); ctx.lineTo(m(0.82), -m(0.6)); ctx.lineTo(m(0.74), -m(1.38)); ctx.quadraticCurveTo(0, -m(1.44), -m(0.74), -m(1.38)); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#1a1206'; ctx.fillRect(-m(0.82), -m(0.62), m(1.64), Math.max(1, m(0.025)));
  // lunette arrière (hayon de break presque vertical)
  const gl = ctx.createLinearGradient(0, -m(1.32), 0, -m(0.98)); gl.addColorStop(0, '#5d6d7c'); gl.addColorStop(1, '#14181c');
  ctx.fillStyle = gl; ctx.beginPath(); ctx.moveTo(-m(0.64), -m(0.98)); ctx.lineTo(m(0.64), -m(0.98)); ctx.lineTo(m(0.58), -m(1.31)); ctx.lineTo(-m(0.58), -m(1.31)); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.beginPath(); ctx.moveTo(-m(0.5), -m(1.3)); ctx.lineTo(-m(0.3), -m(1.3)); ctx.lineTo(-m(0.48), -m(1.0)); ctx.lineTo(-m(0.62), -m(1.0)); ctx.fill();
  // écope de toit noire
  ctx.fillStyle = '#151311'; ctx.beginPath(); ctx.roundRect(-m(0.32), -m(1.5), m(0.64), m(0.1), m(0.03)); ctx.fill();
  // feux arrière (plus vifs au freinage)
  const lit = 0.55 + brake * 0.45;
  for (const sx of [-1, 1]) {
    ctx.fillStyle = `rgba(${Math.round(150 + 105 * lit)},${Math.round(20 + 30 * lit)},20,1)`;
    ctx.fillRect(m(sx * 0.79) - (sx > 0 ? m(0.14) : 0), -m(0.86), m(0.14), m(0.2));
    if (brake > 0.05) { const g = ctx.createRadialGradient(m(sx * 0.72), -m(0.76), 0, m(sx * 0.72), -m(0.76), m(0.6)); g.addColorStop(0, `rgba(255,60,40,${0.5 * brake})`); g.addColorStop(1, 'rgba(255,60,40,0)'); ctx.fillStyle = g; ctx.fillRect(m(sx * 0.72) - m(0.6), -m(1.36), m(1.2), m(1.2)); }
  }
  // pare-chocs chromé et plaque 134
  const ch = ctx.createLinearGradient(0, -m(0.42), 0, -m(0.32)); ch.addColorStop(0, '#f4f1ea'); ch.addColorStop(1, '#6d6a64');
  ctx.fillStyle = ch; ctx.beginPath(); ctx.roundRect(-m(0.86), -m(0.42), m(1.72), m(0.1), m(0.03)); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.fillRect(-m(0.26), -m(0.6), m(0.52), m(0.14));
  ctx.fillStyle = '#111'; ctx.font = `700 ${Math.max(6, m(0.12))}px Bahnschrift, sans-serif`; ctx.textAlign = 'center'; ctx.fillText('134', 0, -m(0.49));
  // échappement : petite fumée au ralenti
  if (v < 1) { ctx.fillStyle = 'rgba(230,225,215,.18)'; ctx.beginPath(); ctx.arc(-m(0.5), -m(0.18) - (Date.now() % 1200) / 1200 * m(0.4), m(0.12), 0, 6.283); ctx.fill(); }
}

function compass(ctx, W, h) {
  ctx.save(); ctx.translate(W - 34, 34);
  ctx.fillStyle = 'rgba(20,16,12,0.72)'; ctx.beginPath(); ctx.arc(0, 0, 24, 0, 6.283); ctx.fill();
  ctx.strokeStyle = 'rgba(255,240,210,0.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(0, 0, 21, 0, 6.283); ctx.stroke();
  ctx.rotate(-h * D2R);
  ctx.fillStyle = '#e0302a'; ctx.beginPath(); ctx.moveTo(0, -17); ctx.lineTo(5, 0); ctx.lineTo(-5, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e8e0cc'; ctx.beginPath(); ctx.moveTo(0, 17); ctx.lineTo(5, 0); ctx.lineTo(-5, 0); ctx.closePath(); ctx.fill();
  ctx.restore();
  const txt = `CAP ${String(Math.round(h) % 360).padStart(3, '0')}°`;
  ctx.font = '700 12px system-ui'; ctx.textAlign = 'center';
  const w = ctx.measureText(txt).width + 14;
  ctx.fillStyle = 'rgba(20,16,12,0.72)'; ctx.beginPath(); ctx.roundRect(W - 34 - w / 2, 64, w, 20, 10); ctx.fill();
  ctx.fillStyle = '#f3e9d0'; ctx.fillText(txt, W - 34, 78);
}
