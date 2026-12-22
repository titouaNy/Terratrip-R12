// Voix : textes préparés pour l'oreille, choix de la voix, consignes de piste.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { speakable, htmlToText, chunks, pickVoice, pauseMs } from '../js/voice.js';
import { cue, createCoach, caseDir } from '../js/guide.js';
import { Run } from '../js/sim.js';
import { SCENARIOS, getScenario } from '../js/scenarios.js';
import { LESSONS } from '../js/lessons.js';

const DT = 0.1;
test('rythme des annonces et des leçons', () => {
  const turn = { p: 'À droite.', seg: 0 };
  for (const p of ['Dans 90 mètres.', 'Prochaine case dans 1,5 kilomètres.']) {
    assert.equal(pauseMs({ p, seg: 0 }, turn), 0);
  }
  assert.equal(pauseMs(turn, undefined), 0);
  assert.ok(pauseMs(turn, { ...turn, seg: 1 }) > pauseMs(turn, turn));
  assert.ok(pauseMs(turn, turn, .85) > pauseMs(turn, turn, 1.2));
});
/** Conduit une mise en situation en obéissant seulement aux consignes affichées. */
function follow(id, opts = {}) {
  const run = new Run(getScenario(id), { mode: opts.mode || 'solo', guided: opts.guided !== false });
  const said = [];
  const coach = createCoach(run, (t) => said.push(t), { guided: run.opts.guided, crew: run.opts.mode === 'crew' });
  const seen = new Set();
  let now = 0, key = '', since = 0;
  for (; now < 4000 && !run.finished; now += DT) {
    const c = coach.tick(now);
    if (c) {
      seen.add(c.kind);
      if (c.key !== key) { key = c.key; since = now; }
      if (now - since < 0.8) { run.advance(DT); continue; } // le temps d'entendre la consigne
      const car = run.car, lim = car.e.limit;
      if (c.kind === 'reset') run.dev.press('ENTER', now * 1000, 50);
      else if (c.kind === 'fuse') { car.target = 0; if (car.v === 0 && run.fuse.fixing == null) run.fixFuse(); }
      else if (c.kind === 'uturn') { car.target = 0; if (car.v < 0.5) { car.uturn(); car.target = 30; } }
      else if (c.key.startsWith('steer')) car.steer(c.key.endsWith('gauche') ? -1 : 1);
      else if (c.kind === 'clock' || c.kind === 'stop') car.target = 0;
      else car.target = lim;
    }
    run.advance(DT);
  }
  coach.tick(now + 1);
  return { run, said, seen };
}

test('unités, sigles et symboles sont dits en toutes lettres', () => {
  assert.equal(speakable('Case 2 dans 850 m, partiel 0,85 km à 50 km/h'), 'Case 2 dans 850 mètres, partiel 0,85 kilomètres à 50 kilomètres-heure');
  assert.equal(speakable('Appuie sur CLR du bas (ENTER)'), 'Appuie sur C L R du bas');
  assert.equal(speakable('maintenir 3 s'), 'maintenir 3 secondes');
  assert.match(speakable('Affiche TSD (3)'), /T S D$/);
  assert.match(speakable('5 min'), /5 minutes/);
});

test('les consignes HTML deviennent des phrases, sans balises ni « Pour aller plus loin »', () => {
  assert.equal(htmlToText('<p>Roule.</p><ol><li>Un</li><li>Deux</li></ol><details><p>caché</p></details>'), 'Roule. Un. Deux.');
  for (const L of LESSONS) for (const s of L.steps) if (s.html) {
    const t = speakable(htmlToText(s.html));
    assert.ok(t.length > 5, `${L.id} : ${s.title}`);
    assert.doesNotMatch(t, /[<>]|undefined|\bkm\b|&\w+;/, `${L.id} : ${s.title}`);
  }
});

test('un texte long est coupé en phrases courtes, sans rien perdre', () => {
  const t = LESSONS[0].steps[0].html, s = speakable(htmlToText(t)), c = chunks(s);
  assert.ok(c.length > 1 && c.every(x => x.length <= 260));
  assert.equal(c.join(' ').replace(/\s/g, ''), s.replace(/\s/g, ''));
});

test('choix de la voix : française, naturelle de préférence, locale hors connexion', () => {
  const V = [{ name: 'Alice', lang: 'en-GB', localService: true }, { name: 'Hortense', lang: 'fr-FR', localService: true }, { name: 'Denise Online (Natural)', lang: 'fr-FR', localService: false }, { name: 'Amélie', lang: 'fr-CA', localService: true }];
  assert.equal(pickVoice(V).name, 'Denise Online (Natural)');
  assert.equal(pickVoice(V, null, false).name, 'Hortense');
  assert.equal(pickVoice(V, 'Amélie').name, 'Amélie');
  assert.equal(pickVoice([V[0]]), null, 'jamais de voix anglaise pour du français');
});

test('en suivant seulement les consignes, le premier parcours se termine sans aucune erreur', () => {
  const { run, said, seen } = follow('premiers-km');
  assert.equal(run.endWhy, 'arrivee');
  const rep = run.report();
  assert.equal(rep.total, 0, JSON.stringify(rep.events.filter(e => e.pen).map(e => e.msg)));
  assert.ok(seen.has('go') && seen.has('reset') && seen.has('left'));
  assert.ok(said.some(t => /démarrer/.test(t)) && said.some(t => /partiel à zéro/.test(t)) && said.at(-1).startsWith('Arrivée'));
  assert.equal(new Set(said).size, said.length, 'rien n’est répété');
});

test('en suivant seulement les consignes, tous les parcours arrivent au bout', () => {
  for (const s of SCENARIOS) { const { run } = follow(s.id); assert.equal(run.endWhy, 'arrivee', s.id); assert.ok(run.cases.every(c => run.rec.has(c.n)), s.id); }
});

test('la direction dite est celle de la tulipe', () => {
  const run = new Run(getScenario('premiers-km'), {});
  assert.equal(caseDir(run, run.cases[1]).dir, 'right');
  assert.equal(caseDir(run, run.cases[2]).txt, 'à gauche');
  assert.equal(caseDir(run, run.cases[3]).dir, 'straight');
});

test('examen : aucune consigne ; équipage : les directions restent au copilote', () => {
  const run = new Run(getScenario('premiers-km'), { guided: false });
  const said = []; const coach = createCoach(run, t => said.push(t), { guided: false });
  run.car.target = 40; for (let t = 0; t < 60; t += DT) { assert.equal(coach.tick(t), null); run.advance(DT); }
  assert.deepEqual(said, []);
  const c = follow('premiers-km', { mode: 'crew' });
  assert.ok(!c.said.some(t => /à gauche|à droite|tout droit/.test(t)), c.said.join(' | '));
  assert.ok(c.said.some(t => /partiel à zéro/.test(t)));
  assert.ok(cue(c.run).title);
});

test('après un détour, le guide demande une fois de s’arrêter pour recaler', () => {
  const run = { car: { v: 14, target: 50, e: { limit: 90 }, edge: 1, lock: 0, upcoming: () => ({ node: 9, list: [{}], idx: 0, dist: 400 }) }, dev: { on: true, powered: true, total: 3 }, clears: [], cases: [], R: {}, lastCase: { n: 2, kind: '' }, nextCase: () => ({ n: 3, totalM: 3000, partial: 1, lm: [], kind: 'arrivee', node: 5 }), progress: () => 2500, pendingRecal: { why: 'detour' } };
  assert.equal(cue(run).title, 'Le total est faux');
  run.car.v = 0; run.car.target = 0;
  assert.match(cue(run).title, /^Recale le total/);
  run.car.v = 14; run.car.target = 50;
  assert.doesNotMatch(cue(run).title, /total/);
});
