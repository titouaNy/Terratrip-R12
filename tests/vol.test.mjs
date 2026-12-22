import test from 'node:test';
import assert from 'node:assert/strict';
import { perch, arc, gap, glide, flightTime, react } from '../js/vol.js';

const R = (left, top, w, h) => ({ left, top, right: left + w, bottom: top + h, width: w, height: h });
const zone = { left: 4, top: 64, right: 386, bottom: 780 };

test('Bravette se pose près de la cible sans toucher aucun bloc', () => {
  const target = R(20, 300, 180, 60), blocks = [R(20, 240, 340, 50), R(20, 370, 340, 90), target];
  const p = perch(target, blocks, zone);
  assert.ok(p, 'il y a la place à droite');
  for (const b of blocks) assert.ok(gap(p.x, p.y, b) > p.r * 1.2, 'flammes comprises, elle reste à côté');
  assert.ok(p.x - p.r >= zone.left && p.x + p.r <= zone.right && p.y - p.r >= zone.top && p.y + p.r <= zone.bottom);
});
test('sans place libre, elle ne se pose pas', () => {
  const keys = []; for (let y = 64; y < 780; y += 46) for (let x = 4; x < 386; x += 60) keys.push(R(x, y, 54, 40));
  assert.equal(perch(keys[40], keys, zone), null);
});
test('le vol part et arrive juste, et reste dans l’écran', () => {
  for (const [a, b] of [[{ x: 350, y: 30 }, { x: 40, y: 700 }], [{ x: 350, y: 30 }, { x: 330, y: 760 }], [{ x: 30, y: 700 }, { x: 350, y: 690 }]]) {
    const p = arc(a, b, 390, 844);
    for (const [u, q] of [[0, a], [1, b]]) assert.ok(Math.hypot(p(u).x - q.x, p(u).y - q.y) < 1e-6);
    for (let u = 0; u <= 1; u += .05) { const m = p(u); assert.ok(m.x >= 0 && m.x <= 390 && m.y >= 0 && m.y <= 844); }
  }
  for (let u = 0, v = -1; u <= 1; u += .02) { assert.ok(glide(u) > v, 'jamais en arrière'); v = glide(u); }
  assert.ok(flightTime(0) >= 500 && flightTime(5000) <= 1100);
});
test('les réactions finissent là où elles ont commencé', () => {
  for (const k of ['bravo', 'erreur']) { const z = react(k, 1.4); assert.ok(z.over); assert.ok(Math.abs(z.dy) < .5 && Math.abs(z.sx - 1) < .05 && Math.abs(z.dim - 1) < .01); }
});
