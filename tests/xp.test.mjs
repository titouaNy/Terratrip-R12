// Expérience et niveaux : barème, gains uniques, série de jours, reprise de la progression existante.
import test from 'node:test';
import assert from 'node:assert/strict';
import { levelOf, grant, runAward, lessonXp, seed, stepMax, RANKS, PTS, RUN_PTS } from '../js/xp.js';
import { LESSONS } from '../js/lessons.js';

const DAY = 864e5;
const T0 = new Date(2026, 10, 28, 10).getTime();

test('niveaux : seuils croissants, niveau 1 à 0 XP, maximum en haut de l’échelle', () => {
  for (let k = 1; k < RANKS.length; k++) assert.ok(RANKS[k][0] > RANKS[k - 1][0]);
  assert.equal(levelOf(0).n, 1);
  assert.equal(levelOf(99).n, 1);
  assert.equal(levelOf(100).n, 2);
  assert.equal(levelOf(100).toNext, 150);
  const top = levelOf(1e6);
  assert.equal(top.n, RANKS.length);
  assert.equal(top.next, null);
  assert.equal(top.pct, 1);
});

test('un exercice ne rapporte qu’une fois ; le premier gain du jour ajoute le bonus de jour', () => {
  let { state, gains } = grant(null, 'step:a:1', 20, 'x', T0);
  assert.deepEqual(gains.map(g => g.pts), [20, PTS.day]);
  assert.equal(state.total, 20 + PTS.day);
  ({ state, gains } = grant(state, 'step:a:1', 20, 'x', T0 + 1000));
  assert.equal(gains.length, 0);
  assert.equal(state.total, 20 + PTS.day);
  ({ state, gains } = grant(state, null, 10, 'séance', T0 + 2000));
  assert.deepEqual(gains.map(g => g.pts), [10]);
  ({ state, gains } = grant(state, null, 10, 'séance', T0 + 3000));
  assert.equal(state.total, 40 + PTS.day, 'sans clé : renouvelable');
});

test('série de jours : continue le lendemain, repart à 1 après un jour sans entraînement', () => {
  let s = grant(null, null, 5, 'x', T0).state;
  assert.equal(s.streak, 1);
  s = grant(s, null, 5, 'x', T0 + DAY).state;
  s = grant(s, null, 5, 'x', T0 + 2 * DAY).state;
  assert.equal(s.streak, 3);
  s = grant(s, null, 5, 'x', T0 + 4 * DAY).state;
  assert.equal(s.streak, 1);
  assert.equal(s.best, 3);
});

test('parcours : plein barème la première fois, moitié en guidé, petit bonus quand on le refait', () => {
  const rep = { scnId: 'premiers-km', title: 'Premiers kilomètres', verdict: 'Réussi', guided: false };
  const [k, pts] = runAward(rep, {});
  assert.equal(pts, RUN_PTS['Réussi']);
  assert.deepEqual(runAward(rep, { [k]: 1 }).slice(0, 2), [null, PTS.runRepeat]);
  assert.equal(runAward(Object.assign({}, rep, { guided: true }), {})[1], RUN_PTS['Réussi'] / 2);
  assert.equal(runAward(Object.assign({}, rep, { verdict: 'Exercice non terminé' }), {}), null);
  assert.equal(runAward(Object.assign({}, rep, { replayFrom: 3 }), {}), null);
});

test('XP d’une leçon : maximum cohérent, tout gagné après la reprise d’une leçon terminée', () => {
  const L = LESSONS[0];
  const max = PTS.lesson + L.steps.reduce((a, s) => a + stepMax(s), 0);
  assert.deepEqual(lessonXp(L, {}), { got: 0, max });
  const s = seed(LESSONS, { [L.id]: { done: true } }, []);
  assert.deepEqual(lessonXp(L, s.keys), { got: max, max });
  assert.equal(s.total, max);
  assert.equal(s.seeded, true);
});

test('reprise : les parcours déjà réussis comptent, une seule fois chacun', () => {
  const r = { scnId: 'etalonnage', title: 'Étalonnage', verdict: 'Parfait', guided: false };
  const s = seed(LESSONS, {}, [r, Object.assign({}, r)]);
  assert.equal(s.total, RUN_PTS.Parfait);
});

test('il y a assez d’XP dans l’app pour atteindre le niveau « Maître du roadbook » sans séance', () => {
  const lessons = LESSONS.reduce((a, L) => a + lessonXp(L, {}).max, 0);
  assert.ok(lessons + 4 * (RUN_PTS.Parfait + RUN_PTS.Parfait / 2) >= RANKS[RANKS.length - 2][0]);
});
