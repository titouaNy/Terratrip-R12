// Tests du banc de roulage des leçons (node --test tests/).
import test from 'node:test';
import assert from 'node:assert/strict';
import { Terratrip, MODEL_CAPS } from '../js/device.js';
import { LESSONS, resetBench, benchAdvance } from '../js/lessons.js';

const newDev = () => new Terratrip({ caps: MODEL_CAPS['303P'], acc: { probe1: 'roue' }, cal: [2196, 2196] });

// Ce que fait le lecteur au début d'une étape : banc remis à zéro, puis réglage propre à l'étape.
function startStep(bench, dev, step) {
  resetBench(bench);
  if (step.setup) step.setup(dev, bench);
}

test('leçon « Total et partiel », étape 3 : le banc roule jusqu’à 0,65 après la démonstration', () => {
  const L = LESSONS.find(l => l.id === 'total-partiel');
  const demo = L.steps.findIndex(s => s.t === 'demo');
  const task = L.steps.findIndex(s => s.title === 'À toi : la case 7');
  assert.ok(demo >= 0 && task > demo);
  const bench = { speed: 40 };
  const dev = newDev();
  // la démonstration s'est arrêtée toute seule à 0,65
  startStep(bench, dev, L.steps[demo]);
  bench.dist = 0.65; bench.stopAt = 0.65; bench.done = true;
  // étape suivante : l'utilisateur clique sur « Rouler »
  startStep(bench, dev, L.steps[task]);
  bench.rolling = true;
  let km = 0;
  for (let i = 0; i < 2000 && bench.rolling; i++) km += benchAdvance(bench, 0.1);
  assert.ok(bench.done, 'le banc doit atteindre son arrêt automatique');
  assert.ok(Math.abs(km - 0.65) < 1e-9, `le banc doit rouler 0,65 km (a roulé ${km})`);
});

test('chaque exercice avec arrêt automatique laisse le banc rouler, quelle que soit l’étape d’avant', () => {
  for (const L of LESSONS) {
    const bench = { speed: 40 };
    const dev = newDev();
    for (const s of L.steps) {
      // pire cas : l'étape d'avant a laissé le banc arrivé au bout d'une base de 5 km
      Object.assign(bench, { dist: 5, stopAt: 5, done: true, rolling: false });
      startStep(bench, dev, s);
      if (s.t !== 'task' || bench.stopAt == null) continue;
      assert.equal(bench.dist, 0, `${L.id} / ${s.title} : le banc doit repartir de 0`);
      if (bench.armOnClear || bench.armOnDir) continue; // la base démarre après la manipulation demandée
      bench.rolling = true;
      benchAdvance(bench, 0.1);
      assert.ok(bench.dist > 0, `${L.id} / ${s.title} : le banc ne roule pas`);
    }
  }
});

// ---------------------------------------------------------------- exercices : jamais bloqués après une erreur
import { prepareStep, armBench } from '../js/lessons.js';

const step = (lessonId, title) => {
  const L = LESSONS.find(l => l.id === lessonId);
  const s = L.steps.find(x => x.title === title);
  assert.ok(s, `${lessonId} / ${title} introuvable`);
  return s;
};
// Un exercice en cours, comme dans le lecteur : appareil, banc, journal des événements.
function session(s) {
  const dev = newDev(); dev.clockOffset = 10 * 3600;
  const bench = { speed: 40 };
  const c = { dev, bench, ev: [] };
  dev.onEvent(e => c.ev.push(e));
  c.restart = () => { prepareStep(dev, bench, s); c.ev.length = 0; };
  c.restart();
  // boucle du lecteur : dt secondes réelles, banc accéléré ×4
  c.run = (secs, dt = 0.05) => {
    for (let t = 0; t < secs; t += dt) {
      const waiting = armBench(bench, c.ev, dev);
      const km = waiting ? 0 : benchAdvance(bench, dt);
      dev.feed(dt * (bench.rolling || km ? 4 : 1), { p1: km * bench.ppk });
    }
  };
  c.press = (k, holdMs = 0) => { dev.press(k, dev.realT, holdMs); };
  c.ok = () => !!s.check(c);
  return c;
}

test('toutes les étapes : on peut y aller directement, sans validation automatique ni erreur', () => {
  for (const L of LESSONS) for (const s of L.steps) {
    if (s.t !== 'task') continue;
    const c = session(s);
    assert.equal(c.ok(), false, `${L.id} / ${s.title} se valide sans rien faire`);
  }
});

test('Total et partiel : CLR du bas trop tôt, puis « Recommencer l’étape » : l’exercice se valide', () => {
  const s = step('total-partiel', 'À toi : la case 7');
  const c = session(s);
  c.bench.rolling = true; c.run(5); // ≈ 0,22 km
  c.press('ENTER'); // trop tôt
  c.run(30); // le banc finit sa base
  c.press('ENTER');
  assert.equal(c.ok(), false, 'l’erreur doit bien faire échouer cet essai');
  c.restart();
  c.bench.rolling = true; c.run(30);
  c.press('ENTER');
  assert.ok(c.ok(), 'après « Recommencer », la bonne manipulation valide');
});

test('Étalonnage 1 km : un CLR du bas de trop pendant la base la relance au lieu de bloquer', () => {
  const s = step('etalonnage-auto', 'À toi : roule 1,000 km');
  const c = session(s);
  c.press('ENTER'); c.run(3); c.press('ENTER'); // second appui pendant la base
  c.run(40);
  assert.ok(c.bench.done);
  assert.ok(c.ok(), `partiel ${c.dev.inter.toFixed(2)} au bout de la base relancée`);
});

test('Gel : deux FRZ trop rapprochés, puis un vrai gel de 300 m : l’exercice se valide', () => {
  const s = step('gel', 'À toi : gèle, roule, relance');
  const c = session(s);
  c.bench.rolling = true;
  c.press('FRZ'); c.run(0.5); c.press('FRZ');
  assert.equal(c.ok(), false);
  c.press('FRZ'); c.run(8); c.press('FRZ');
  assert.ok(c.ok());
});

test('Comptage inverse : ± de trop avant de rouler, puis la bonne manipulation : l’exercice se valide', () => {
  const s = step('inverse', 'À toi : revenir de 0,40');
  const c = session(s);
  c.press('PM'); c.press('PM'); // décroissant puis croissant par erreur : le banc part en avançant
  c.run(30);
  assert.equal(c.ok(), false);
  c.press('PM'); c.run(40); c.press('PM');
  assert.ok(c.ok(), `partiel ${c.dev.inter.toFixed(3)}, sens ${c.dev.dir}`);
});

test('TOP sur TSD 1 : partiel remis à zéro trop tôt, puis le TOP refait correctement : l’exercice se valide', () => {
  const s = step('chrono', 'À toi : le TOP sur TSD 1');
  const c = session(s);
  c.press('TSD'); c.press('ENTER'); // partiel à zéro trop tôt
  c.run(10);
  c.press('CLR'); c.run(1); c.press('ENTER'); // départ du chrono puis partiel, dans les 5 s
  assert.ok(c.ok());
});

test('Sonde : PROBE maintenu 3 s par erreur, puis « Recommencer l’étape » : l’exercice se valide', () => {
  const s = step('sonde', 'À toi : le compteur ne bouge plus');
  const c = session(s);
  c.press('PROBE', 3200); c.press('PROBE');
  assert.equal(c.ok(), false);
  c.restart(); c.press('PROBE');
  assert.ok(c.ok());
});

test('« Recommencer l’étape » remet un appareil propre : allumé, écran DIS, sans saisie, gel ni sens inverse', () => {
  const s = step('correction', 'À toi : recale sur la case 9');
  const c = session(s);
  c.press('FRZ'); c.press('PM'); c.press('DISSET'); c.press('CAL'); c.dev.toggleSwitch();
  c.restart();
  assert.equal(c.dev.on, true); assert.equal(c.dev.mode, 'DIS'); assert.equal(c.dev.entry, null);
  assert.equal(c.dev.frz, null); assert.equal(c.dev.dir, 1); assert.equal(c.dev.held.size, 0);
  c.press('DISSET'); for (const k of ['PROBE', 'PROBE', 'TSD', 'DIS', 'CAL']) c.press(k); c.press('ENTER'); // 0 0 3 5 2
  assert.ok(c.ok(), `total ${c.dev.total}`);
});

// ---------------------------------------------------------------- messages d'erreur : jamais sur un bon appui
import { keyTrack } from '../js/lessons.js';

// Joue la solution (« Montre-moi ») comme le lecteur et relève les événements qui ne viennent pas d'un bon appui.
function playShow(s, c) {
  const track = keyTrack(s.show), bad = [];
  c.dev.onEvent(e => { const good = track.expected(e, c.bench); if (!good && !['key', 'digit', 'screen', 'disset_open', 'timeset_open', 'calset_open', 'cal_show'].includes(e.type)) bad.push(e.type); if (s.miss && s.miss(e, c)) bad.push('miss ' + e.type); });
  let now = c.dev.realT;
  for (const x of s.show) {
    if (x.roll) c.bench.rolling = true;
    if (x.roll === 'done') c.run(60);
    if (x.k === 'SWITCH') c.dev.toggleSwitch(); else if (x.k) c.dev.press(x.k, now, x.hold || 0);
    now += (x.hold || 0) + (x.wait || 300); c.run((x.wait || 300) / 1000); c.dev.tick(now);
  }
  c.run(1);
  return bad;
}

test('chaque exercice : « Montre-moi » le réussit, et aucun bon appui n’est signalé comme une erreur', () => {
  for (const L of LESSONS) for (const s of L.steps) {
    if (s.t !== 'task') continue;
    const c = session(s), bad = playShow(s, c);
    assert.ok(c.ok(), `${L.id} / ${s.title} : la solution montrée ne valide pas l’exercice`);
    assert.deepEqual(bad, [], `${L.id} / ${s.title} : bon appui signalé comme une erreur`);
  }
});

test('un mauvais résultat dit ce qui manque', () => {
  const run = (lesson, title, play) => { const s = step(lesson, title), c = session(s), out = []; c.dev.onEvent(e => { const m = s.miss(e, c); if (m) out.push(m); }); play(c); return out.join(' '); };
  assert.match(run('correction', 'À toi : recale sur la case 9', c => { for (const k of ['DISSET', 'TSD', 'DIS', 'CAL', 'PROBE', 'ENTER']) c.press(k); }), /35,20 km : il faut 3,52 km/);
  assert.match(run('etalonnage-manuel', 'À toi : C2 = 2273, en service', c => { for (const k of ['CAL', 'CALSET', 'CAL', 'CAL', 'TIME', 'TSD', 'ENTER']) c.press(k); }), /Tu as changé C1/);
  assert.match(run('gel', 'À toi : gèle, roule, relance', c => { c.press('FRZ'); c.run(1); c.press('FRZ'); }), /a roulé 0 m.*Appuie sur Rouler/);
  assert.match(run('moyenne', 'À toi : moyenne remise à zéro', c => c.press('FRZ')), /pas sur l’écran TSD 4/);
  assert.match(run('chrono', 'À toi : le TOP sur TSD 1', c => { c.press('TSD'); c.press('CLR'); c.run(6); c.press('ENTER'); }), /Plus de 5 secondes/);
});

test('case 7 : CLR du bas avant la fin du roulage reste une erreur', () => {
  const s = step('total-partiel', 'À toi : la case 7'), t = keyTrack(s.show);
  assert.equal(t.expected({ type: 'key', key: 'ENTER' }, { done: false }), false); assert.equal(t.early(), true);
  assert.equal(t.expected({ type: 'key', key: 'ENTER' }, { done: true }), true); assert.equal(t.early(), false);
});

// ---------------------------------------------------------------- la case de roadbook montrée pendant la leçon
import { CASES } from '../js/lessons.js';
import { caseHTML, compareHTML } from '../js/tulip.js';

const virgule = (v) => v.toFixed(2).replace('.', ',');

test('une étape qui parle d’une case précise la montre, avec les mêmes distances', () => {
  let n = 0;
  for (const L of LESSONS) for (const s of L.steps) {
    const txt = `${s.q || ''} ${s.html || ''}`.replace(/<[^>]+>/g, '');
    const nums = [...txt.matchAll(/\bcase (\d+)/g)].map((m) => Number(m[1]));
    if (!nums.length) continue;
    const id = `${L.id} / ${s.title}`; n++;
    assert.ok(s.rb, `${id} : la case ${nums[0]} n’est pas montrée`);
    if (s.rb.rows) {
      assert.deepEqual(s.rb.rows.map((r) => r[0]), nums, id);
      for (const [k, a, b] of s.rb.rows) assert.ok(txt.includes(`case ${k} = ${virgule(a)} / ${virgule(b)}`), `${id} : case ${k}`);
    } else {
      assert.ok(nums.every((k) => k === s.rb.c), id);
      assert.ok((txt + (s.choices || []).map((c) => c.t).join(' ')).includes(virgule(CASES[s.rb.c].total)), `${id} : distance totale différente`);
    }
  }
  assert.ok(n >= 7);
});

test('la case montrée porte ses deux distances et son numéro', () => {
  for (const c of Object.values(CASES)) {
    const h = caseHTML(c, true);
    for (const x of [virgule(c.total), virgule(c.partial), `<i>${c.n}</i>`, 'class="tulip"']) assert.ok(h.includes(x), `case ${c.n} : ${x}`);
  }
  assert.ok(compareHTML([[2, 1.2, 1.25]]).includes('1,25'));
});
