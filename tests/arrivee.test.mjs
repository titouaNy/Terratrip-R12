// L'écran d'arrivée : un parcours parfait ne se contredit pas, et le bouton principal mène au bon endroit.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Run } from '../js/sim.js';
import { getScenario } from '../js/scenarios.js';
import { createCoach } from '../js/guide.js';
import { arrival } from '../js/arrivee.js';

function drive(id, limit = 1500) {
  const run = new Run(getScenario(id), { mode: 'solo', guided: true }), coach = createCoach(run, () => {}, { guided: true });
  let key = '', since = 0;
  for (let now = 0; now < limit && !run.finished; now += .2) {
    const c = coach.tick(now), car = run.car;
    if (c && c.key !== key) { key = c.key; since = now; }
    if (c && now - since > .8) {
      if (c.kind === 'reset') run.dev.press('ENTER', now * 1000, 50);
      else if (c.key.startsWith('steer')) car.steer(c.key.endsWith('gauche') ? -1 : 1);
      else car.target = car.e.limit;
    }
    run.advance(.2);
  }
  if (!run.finished) run.finish();
  return run.report();
}
const next = { href: '#/lecon/etalonnage-auto', title: 'Étalonner sur 1 km' };

test('parcours parfait : ni « Hors parcours » à l’arrivée, ni « Tu as décroché »', () => {
  const rep = drive('premiers-km');
  assert.equal(rep.verdict, 'Parfait');
  assert.equal(rep.drop, null);
  assert.ok(!rep.events.some(e => e.code === 'off'));
  const a = arrival(rep, next);
  assert.equal(a.main.href, next.href);
  assert.match(a.facts, /^5 cases sur 5/);
});
test('parcours abandonné : le bouton principal recommence', () => {
  const rep = drive('premiers-km', 60);
  assert.equal(rep.verdict, 'Exercice non terminé');
  assert.equal(arrival(rep, next).main.again, true);
});
test('à retravailler : le bouton principal mène à l’exercice, et sans étape suivante on propose les parcours', () => {
  const rep = Object.assign(drive('premiers-km'), { verdict: 'À retravailler', total: 60, events: [{ code: 'partial_missed', cat: 'manip', pen: 60 }] });
  const a = arrival(rep, null);
  assert.match(a.main.href, /^#\/lecon\/total-partiel/);
  assert.equal(a.other.href, '#/parcours');
});
