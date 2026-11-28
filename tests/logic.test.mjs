// Tests de logique (node --test tests/) : appareil, piste, scénarios.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Terratrip, MODEL_CAPS } from '../js/device.js';
import { Run } from '../js/sim.js';
import { SCENARIOS, getScenario } from '../js/scenarios.js';

const caps303 = MODEL_CAPS['303P'];
const dev303 = (acc = {}) => new Terratrip({ caps: caps303, acc: Object.assign({ probe1: 'roue' }, acc), cal: [2000, 2000] });
// fait « rouler » l'appareil : km vrais à 2000 impulsions/km
const roll = (d, km, secs = 60, ppk = 2000) => { const n = 100; for (let i = 0; i < n; i++) d.feed(secs / n, { p1: km * ppk / n }); };
const KEY = { 0: 'PROBE', 1: 'FRZ', 2: 'CAL', 3: 'TSD', 4: 'CALSET', 5: 'DIS', 6: 'DISSET', 7: 'TIME', 8: 'TIMESET', 9: 'PM' };
const type = (d, digits, t = 0) => { for (const ch of digits) d.press(KEY[ch], t, 30); };

test('CLR du bas : partiel à zéro immédiat, le total reste intact', () => {
  const d = dev303(); roll(d, 1.234);
  assert.equal(d.total.toFixed(3), '1.234');
  d.keyDown('ENTER', 0);
  assert.equal(d.inter, 0, 'immédiat, dès l’appui');
  d.keyUp('ENTER', 80);
  assert.equal(d.total.toFixed(3), '1.234');
});

test('CLR du haut : appui court sans effet, 3 s efface le total', () => {
  const d = dev303(); roll(d, 0.5);
  d.press('CLR', 0, 500);
  assert.equal(d.total.toFixed(2), '0.50');
  d.keyDown('CLR', 1000); d.tick(3500); assert.equal(d.total.toFixed(2), '0.50'); d.tick(4001); d.keyUp('CLR', 4100);
  assert.equal(d.total, 0);
  assert.equal(d.inter.toFixed(2), '0.50', 'le partiel n’est pas touché');
});

test('FRZ : « F » affiché, distances figées, total continue, partiel reparti de zéro en interne', () => {
  const d = dev303(); roll(d, 1.0);
  d.press('FRZ');
  const v1 = d.view();
  assert.equal(v1.rows[0].mark, 'F');
  roll(d, 0.3);
  assert.equal(d.view().rows[0].v, v1.rows[0].v, 'total affiché figé');
  assert.equal(d.total.toFixed(2), '1.30', 'total interne continue');
  assert.equal(d.inter.toFixed(2), '0.30', 'partiel interne reparti de zéro');
  d.press('FRZ');
  assert.equal(d.view().rows[1].v, '0.30');
});

test('±, PROBE et touche 0 maintenue 3 s', () => {
  const d = dev303(); roll(d, 1);
  d.press('PM', 0, 100); assert.equal(d.dir, -1); assert.equal(d.view().rows[0].mark, '-');
  d.press('PM', 200, 100); assert.equal(d.dir, 1);
  d.press('PROBE', 400, 100); assert.equal(d.probe, 'off', 'sans sonde 2 : P1 → OFF');
  d.press('PROBE', 600, 100); assert.equal(d.probe, '1');
  const d2 = dev303({ probe2: 'roue' });
  const seen = []; for (let i = 0; i < 3; i++) { d2.press('PROBE', i * 200, 100); seen.push(d2.probe); }
  assert.deepEqual(seen, ['off', '2', '1']);
  d.press('PROBE', 1000, 3100);
  assert.equal(d.total, 0); assert.equal(d.inter, 0); assert.equal(d.probe, '1', 'l’appui long ne change pas la sonde');
});

test('Écrans : DIS, TIME, TSD 1 → 4 avec TSD maintenu 3 s', () => {
  const d = dev303();
  d.press('TIME'); assert.equal(d.screenId(), 'TIME');
  d.press('TSD'); assert.equal(d.screenId(), 'TSD1');
  const seen = []; for (let i = 0; i < 4; i++) { d.press('TSD', i * 5000, 3100); seen.push(d.screenId()); }
  assert.deepEqual(seen, ['TSD2', 'TSD3', 'TSD4', 'TSD1']);
  d.press('DIS'); assert.equal(d.screenId(), 'DIS');
});

test('DIS SET : 0,00, chiffres, CLR du bas valide ; CLR du haut recommence', () => {
  const d = dev303(); roll(d, 2.0);
  d.press('DISSET');
  type(d, '00999'); d.press('CLR');
  assert.equal(d.entry.val, 0, 'CLR du haut : saisie remise à 0,00');
  type(d, '00352'); d.press('ENTER');
  assert.equal(d.total.toFixed(2), '3.52');
  assert.equal(d.entry, null);
});

test('Étalonnage : CAL affiche 3 s, CAL CAL choisit l’autre, CAL SET, refus sous 100', () => {
  const d = dev303();
  d.cal = [2196, 2300];
  d.press('CAL', 0); assert.equal(d.calShow.idx, 0);
  d.tick(3100); assert.equal(d.calShow, null); assert.equal(d.calSel, 0, 'simple consultation');
  d.press('CAL', 4000); d.press('CAL', 4500); assert.equal(d.calShow.idx, 1);
  d.tick(7600); assert.equal(d.calSel, 1, 'C2 retenue après 3 s');
  d.press('CAL', 8000); d.press('CALSET', 8200); type(d, '0050', 8300); d.press('ENTER', 8400);
  assert.equal(d.view().msg, 'Erreur'); assert.ok(d.entry, 'saisie toujours ouverte');
  type(d, '0100', 8500); d.press('ENTER', 8600);
  assert.equal(d.cal[1], 100); assert.equal(d.cal[0], 2196);
});

test('Méthode 0100 : 1 km donne le numéro à lire sur le partiel', () => {
  const d = dev303();
  d.press('CAL'); d.press('CALSET'); type(d, '0100'); d.press('ENTER');
  d.press('ENTER'); // partiel à zéro
  roll(d, 1, 60, 2284);
  assert.equal(d.view().rows[1].v, '22.84');
});

test('Chrono : départ, figé à l’écran (continue en interne), direct, zéro 3 s ; heure TIME SET', () => {
  const d = dev303();
  d.press('TIME');
  d.press('ENTER', 0, 100); assert.ok(d.sw.running);
  roll(d, 0, 10);
  d.press('ENTER', 200, 100); assert.equal(Math.round(d.sw.held), 10);
  roll(d, 0, 5);
  assert.equal(d.view().rows[1].v, '00:10', 'affichage figé');
  assert.equal(Math.round(d.swValue()), 15, 'le chrono continue en interne');
  d.press('ENTER', 400, 100); assert.equal(d.view().rows[1].v, '00:15');
  d.press('ENTER', 600, 3100); assert.equal(d.swValue(), 0); assert.ok(!d.sw.running);
  d.press('TIMESET'); type(d, '2402'); d.press('ENTER');
  assert.equal(d.view().msg, 'Erreur');
  type(d, '0941'); d.press('ENTER');
  assert.equal(d.view().rows[0].v, '09:41:00');
});

test('Interrupteur : éteint ne compte pas, mémoire gardée au rallumage', () => {
  const d = dev303(); roll(d, 1);
  d.setSwitch(false); roll(d, 1);
  assert.equal(d.view().on, false);
  d.setSwitch(true);
  assert.equal(d.total.toFixed(2), '1.00');
});

test('chaque parcours se construit et ses cases sont cohérentes', () => {
  for (const s of SCENARIOS) {
    const r = new Run(s, { device: { caps: caps303, acc: { probe1: 'roue' } } });
    assert.ok(r.cases.length >= 5, s.id);
    for (let i = 1; i < r.cases.length; i++) assert.ok(r.cases[i].total > r.cases[i - 1].total);
  }
});

// Pilote automatique : vise la sortie du roadbook à chaque nœud, sauf demande contraire
function drive(run, { speed = 45, maxT = 3000, onTick } = {}) {
  const car = run.car;
  let t = 0;
  while (!run.finished && t < maxT) {
    if (run.paused) break;
    const R = run.R;
    const nn = car.nextNode();
    const ri = R.nodes.indexOf(nn);
    const u = car.upcoming();
    if (u.list.length > 1 && ri >= 0 && ri < R.edges.length) {
      const idx = u.list.findIndex(x => x.edge === R.edges[ri]);
      if (idx >= 0 && !(run.scn.forceWrong && nn === run.scn.forceWrong.node && !run.forced)) car.sel = idx - u.def;
    }
    if (car.target === 0 && !(run.sector && run.sector.countdown != null) && car.lock <= 0) car.target = speed;
    else if (car.target !== 0) car.target = Math.min(speed, car.e.limit);
    if (onTick && onTick(run) === 'stop') break;
    run.advance(0.2); t += 0.2;
  }
}

const mk = (id, extra = {}) => new Run(getScenario(id), Object.assign({ device: { caps: caps303, acc: { probe1: 'roue' } } }, extra));

test('Premiers kilomètres : parcours complet, partiels remis à zéro, aucun point', () => {
  const run = mk('premiers-km');
  let lastN = 1;
  drive(run, { onTick: (r) => { if (r.lastCase && r.lastCase.n !== lastN) { lastN = r.lastCase.n; r.setRb(lastN); r.dev.press('ENTER', r.t * 1000, 50); } else if (r.nextCase()) r.setRb(r.nextCase().n - 1); } });
  const rep = run.report();
  assert.equal(run.endWhy, 'arrivee');
  assert.equal(rep.total, 0, JSON.stringify(rep.events.filter(e => e.pen)));
  for (const c of rep.cases.slice(1)) assert.ok(Math.abs(c.errM) <= 15, `écart case ${c.n} = ${c.errM}`);
});

test('Partiel oublié : faute de manipulation signalée', () => {
  const run = mk('premiers-km');
  drive(run);
  assert.ok(run.events.some(e => e.code === 'partial_missed'));
});

test('Mauvaise direction : distance et temps augmentent, recalage remet d’aplomb', () => {
  // référence sans erreur
  const ref = mk('premiers-km'); drive(ref);
  const tRef = ref.t;
  // on prend la mauvaise branche à la case 2 puis demi-tour
  const run = mk('premiers-km');
  let phase = 0;
  drive(run, { onTick: (r) => {
    const car = r.car;
    if (phase === 0) { if (car.nextNode() === 'C2' && car.distToNext() < 80) { const u = car.upcoming(); car.sel = u.list.findIndex(x => r.map.edges[x.edge].b === 'x1') - u.def; } if (r.offRoute) phase = 1; return; }
    if (phase === 1 && car.deadEnd) { car.uturn(); car.target = 40; phase = 2; return; }
    if (phase === 2 && r.onTrack()) { // retour à la case 2 : recalage DIS SET 0.85 → total
      const c2 = r.cases[1];
      r.dev.press('DISSET', r.t * 1000, 50);
      const digits = String(Math.round(c2.total * 100)).padStart(5, '0');
      for (const ch of digits) r.dev.press(KEY[ch], r.t * 1000, 30);
      r.dev.press('ENTER', r.t * 1000, 30);
      r.dev.press('ENTER', r.t * 1000 + 100, 30); // partiel à zéro
      phase = 3;
    }
  } });
  assert.equal(run.endWhy, 'arrivee');
  assert.ok(run.t > tRef + 30, `temps ${run.t} vs ${tRef}`);
  assert.ok(run.car.odo > ref.car.odo + 700, 'distance parcourue plus longue');
  assert.ok(run.events.some(e => e.code === 'nav_wrong'));
  const back = run.events.find(e => e.code === 'back');
  assert.ok(back && back.detour > 700, 'détour mesuré');
  assert.ok(run.events.some(e => e.code === 'recal'), 'recalage reconnu');
  const last = run.report().cases.at(-1);
  assert.ok(Math.abs(last.errM) <= 30, `après recalage, écart à l'arrivée ${last.errM} m`);
});

test('Erreur de piste : le scénario force la mauvaise piste et permet de repartir du bon repère', () => {
  const run = mk('erreur-piste');
  let phase = 0;
  drive(run, { onTick: (r) => {
    const car = r.car;
    if (phase === 0 && r.offRoute) phase = 1;
    if (phase === 1 && car.deadEnd) { car.uturn(); car.target = 40; phase = 2; }
    if (phase === 2 && r.onTrack()) { phase = 3; }
  } });
  assert.equal(run.endWhy, 'arrivee');
  assert.ok(run.events.some(e => e.code === 'nav_wrong'), 'mauvaise piste détectée');
  assert.ok(run.events.some(e => e.code === 'back'), 'retour sur le parcours');
  assert.ok(run.events.some(e => e.code === 'recal_missing'), 'sans recalage, la faute est signalée');
  const rep = run.report();
  assert.ok(rep.drop != null, 'case de décrochage proposée');
  // rejeu depuis la case de décrochage : Terratrip recalé, navigation reprend
  const snap = rep.snapshots[run.cases.find(c => c.n === rep.drop).ri];
  const again = mk('erreur-piste', { restore: snap });
  assert.equal(again.dev.total.toFixed(2), run.cases.find(c => c.n === rep.drop).total.toFixed(2));
  again.forced = true;
  drive(again);
  assert.equal(again.endWhy, 'arrivee');
  assert.ok(!again.events.some(e => e.code === 'nav_wrong'));
});

test('Signe avance/retard : rouler trop lentement donne du retard (écart positif)', () => {
  const run = mk('etape-complete');
  drive(run, { speed: 25, onTick: (r) => { if (r.fuse && r.fuse.broken) { r.car.target = 0; if (r.car.v < 0.1 && r.fuse.fixing == null) r.fixFuse(); return; } } });
  const cps = run.report().cps;
  assert.ok(cps.length >= 2, 'contrôles atteints');
  assert.ok(cps[0].delta > 0, `CP1 delta ${cps[0].delta}`);
  assert.match(run.events.find(e => e.code === 'cp').msg, /retard/);
  const fast = mk('etape-complete');
  drive(fast, { speed: 60, onTick: (r) => { if (r.fuse && r.fuse.broken) { r.car.target = 0; if (r.car.v < 0.1 && r.fuse.fixing == null) r.fixFuse(); return; } } });
  const c2 = fast.report().cps;
  assert.ok(c2[0].delta < 0, `CP1 delta rapide ${c2[0].delta}`);
  assert.match(fast.events.find(e => e.code === 'cp').msg, /avance/);
});

test('Étalonnage : la méthode 0100 corrige la dérive, et le recalage est contrôlé', () => {
  const run = mk('etalonnage');
  const n = (id) => run.cases.find(c => c.node === id);
  let done0 = false, done1 = false;
  drive(run, { onTick: (r) => {
    const d = r.dev, t = r.t * 1000;
    if (!done0 && r.lastCase === n('B0') && r.car.v < 0.1) { done0 = true; d.press('CAL', t); d.press('CAL', t); d.press('CALSET', t); type(d, '0100', t); d.press('ENTER', t); d.press('ENTER', t + 50); }
    if (!done1 && r.lastCase === n('B1') && r.car.v < 0.1) {
      done1 = true;
      const read = Math.round(d.inter * 100); // ex. 22,84 → 2284
      d.press('CAL', t); d.press('CALSET', t); type(d, String(read).padStart(4, '0'), t); d.press('ENTER', t);
      d.press('DISSET', t); type(d, String(Math.round(n('B1').total * 100)).padStart(5, '0'), t); d.press('ENTER', t); d.press('ENTER', t + 50);
    }
  } });
  assert.equal(run.endWhy, 'arrivee');
  assert.ok(Math.abs(run.dev.activeCal() - 2284) <= 3, `numéro ${run.dev.activeCal()}`);
  assert.ok(run.events.some(e => e.code === 'cal_ok'));
  assert.ok(run.events.some(e => e.code === 'recal_ok'), 'recalage après étalonnage reconnu');
  assert.ok(!run.events.some(e => e.code === 'recal_missing'));
  const k1 = run.report().cases.find(c => c.n === n('K1').n);
  assert.ok(Math.abs(k1.errM) <= 15, `écart borne de contrôle ${k1.errM} m`);
});

test('Étalonnage : dérive proportionnelle à la distance', () => {
  const run = mk('etalonnage');
  drive(run, { onTick: (r) => { if (r.lastCase && r.lastCase.n >= 4) return 'stop'; } });
  const rep = run.report();
  const e2 = rep.cases[1].errM, e3 = rep.cases[2].errM;
  assert.ok(e2 > 30 && e3 > e2 * 1.8, `dérive ${e2} → ${e3}`);
});
