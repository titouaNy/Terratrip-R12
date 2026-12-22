import { test } from 'node:test';
import assert from 'node:assert/strict';
import { measure, createPulse, soundAt, FPS } from '../js/soleil.js';
import { INTRO } from '../js/paroles.js';

test('le soleil suit la force du vrai son : nul en silence, fort sur la voix', () => {
  const rate = 24000, x = new Float32Array(rate * 2);
  for (let i = rate; i < x.length; i++) x[i] = .4 * Math.sin(i * 2 * Math.PI * 220 / rate); // une seconde de silence, puis un son grave
  const s = measure(x, rate);
  assert.equal(s.level.length, 2 * FPS);
  assert.ok(s.level[30] < .01 && s.level[90] > .9);
  assert.ok(s.grave[90] > .9);
});

test('le mouvement monte vite, puis le soleil se rendort', () => {
  const p = createPulse(), fort = { level: 1, grave: 1, medium: 1, aigu: 1 };
  for (let i = 0; i < 12; i++) p.step(1 / 60, fort, true);
  assert.ok(p.level > .9 && p.awake > .7);
  for (let i = 0; i < 240; i++) p.step(1 / 60, null, false);
  assert.ok(p.level < .001 && p.awake < .01);
});

test('mouvements réduits : le soleil reste calme', () => {
  const p = createPulse(true), fort = { level: 1, grave: 1, medium: 1, aigu: 1 };
  for (let i = 0; i < 60; i++) p.step(1 / 60, fort, true);
  assert.ok(p.level < .41 && p.t === 0);
});

test('rien ne bouge entre deux phrases ni quand la voix se tait', () => {
  assert.equal(soundAt(null, false, 1), null);
  assert.equal(soundAt(null, true, 1), null);
});

test('Bravette se présente, puis invite à appuyer sur Commencer', () => {
  assert.match(INTRO[0], /je suis Bravette/);
  assert.match(INTRO.at(-1), /Commencer/);
});
