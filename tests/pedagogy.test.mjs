// Tests de la pédagogie : « Montre-moi », révisions espacées, calculs d'étalonnage (node --test tests/).
import test from 'node:test';
import assert from 'node:assert/strict';
import { Terratrip, MODEL_CAPS } from '../js/device.js';
import { LESSONS, prepareStep, armBench, benchAdvance, REMEDY, stepLink } from '../js/lessons.js';
import { review, pickSession, INTERVALS, DAY, gestures } from '../js/mastery.js';
import { calFrom0100, calCorrect } from '../js/car.js';

// Exercice simulé comme dans le lecteur : la boucle fait avancer le banc, l'appareil et son horloge.
function session(s) {
  const dev = new Terratrip({ caps: MODEL_CAPS['303P'], acc: { probe1: 'roue' }, cal: [2196, 2196] });
  dev.clockOffset = 10 * 3600;
  const bench = { speed: 40 };
  const c = { dev, bench, ev: [] };
  dev.onEvent(e => c.ev.push(e));
  prepareStep(dev, bench, s); c.ev.length = 0;
  let realT = 0;
  c.run = (secs, dt = 0.05) => {
    for (let t = 0; t < secs; t += dt) {
      realT += dt * 1000; dev.tick(realT);
      const waiting = armBench(bench, c.ev, dev);
      const km = waiting ? 0 : benchAdvance(bench, dt);
      const ghost = bench.ghost && !bench.rolling ? 0.004 * dt : 0;
      dev.feed(dt * (bench.rolling || km ? 4 : 1), { p1: (km + ghost) * bench.ppk });
    }
  };
  // rejoue une séquence « Montre-moi » comme runSeq
  c.play = (seq) => {
    for (const st of seq) {
      if (st.roll === 'start') bench.rolling = true;
      if (st.roll === 'done') { bench.speed = 110; bench.rolling = true; for (let n = 0; n < 4000 && !bench.done; n++) c.run(0.05); bench.speed = 40; }
      if (st.k === 'SWITCH') dev.toggleSwitch();
      else if (st.k) { dev.keyDown(st.k, realT); c.run((st.hold || 220) / 1000); dev.keyUp(st.k, realT); }
      c.run((st.wait || (st.say ? 1400 : 450)) / 1000);
    }
  };
  return c;
}

test('chaque « Montre-moi » réussit vraiment son exercice', () => {
  let n = 0;
  for (const L of LESSONS) for (const s of L.steps) {
    if (s.t !== 'task') continue;
    assert.ok(s.show && s.brief && s.clue && s.g, `${L.id} / ${s.title} : il manque la consigne courte, la piste ou « Montre-moi »`);
    const c = session(s);
    assert.equal(!!s.check(c), false, `${L.id} / ${s.title} : réussi avant d’avoir rien fait`);
    c.play(s.show);
    assert.ok(s.check(c), `${L.id} / ${s.title} : « Montre-moi » ne valide pas l’exercice`);
    n++;
  }
  assert.ok(n >= 22);
});

test('parasites : le partiel avance à l’arrêt, une coupure de 2 s ne suffit pas, une de 6 s oui', () => {
  const s = LESSONS.find(l => l.id === 'pannes').steps.find(x => x.g === 'parasites');
  const c = session(s);
  c.run(5);
  assert.ok(c.dev.inter > 0.01, 'les parasites font avancer le partiel');
  c.dev.toggleSwitch(); c.run(2); c.dev.toggleSwitch();
  assert.equal(!!s.check(c), false);
  c.dev.toggleSwitch(); c.run(6); c.dev.toggleSwitch(); c.run(0.2);
  assert.ok(s.check(c));
  const before = c.dev.inter; c.run(5);
  assert.equal(c.dev.inter, before, 'plus de parasites après la coupure');
});

test('révisions espacées : réussite → J+1, J+3, J+7… ; échec → la boîte redescend et revient dans 10 min', () => {
  const t = 1e12;
  let st = review(undefined, true, t);
  assert.equal(st.box, 1); assert.equal(st.due, t + INTERVALS[1] * DAY);
  st = review(st, true, t); st = review(st, true, t);
  assert.equal(st.box, 3); assert.equal(st.due, t + 7 * DAY);
  st = review(st, false, t);
  assert.equal(st.box, 1); assert.equal(st.due, t + 10 * 60e3); assert.equal(st.ko, 1);
});

test('séance du jour : d’abord les gestes dus (les plus fragiles en premier), puis les nouveaux des leçons faites', () => {
  const list = gestures(), now = 1e12;
  const [a, b, c2] = list;
  const m = { [a.g]: { box: 3, due: now - 1 }, [b.g]: { box: 0, due: now - 1 }, [c2.g]: { box: 2, due: now + DAY } };
  const done = { [list[5].lesson.id]: true };
  const pick = pickSession(m, list, done, now);
  assert.equal(pick[0].g, b.g); assert.equal(pick[1].g, a.g);
  assert.ok(!pick.some(x => x.g === c2.g), 'un geste pas encore dû n’est pas proposé');
  assert.ok(pick.slice(2).every(x => done[x.lesson.id] && !m[x.g]));
});

test('chaque erreur du débriefing renvoie à une étape de leçon qui existe', () => {
  for (const [code, r] of Object.entries(REMEDY)) {
    const href = stepLink(r.lesson, r.step);
    const [, , id, k] = href.split('/');
    const L = LESSONS.find(l => l.id === id);
    assert.ok(L, `${code} : leçon ${r.lesson}`);
    assert.equal(L.steps[Number(k || 0)].title, r.step, `${code} : étape ${r.step}`);
  }
});

test('calculs d’étalonnage : méthode 0100 et correction sur une base', () => {
  assert.equal(calFrom0100('22,84'), 2284);
  assert.equal(calFrom0100('23.10'), 2310);
  assert.equal(calFrom0100(''), null);
  assert.equal(calCorrect(2200, '1,45', '1,50'), 2127);
  assert.equal(calCorrect(2200, '', '1,50'), null);
});
