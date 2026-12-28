// L'élève découvre le Terratrip : les leçons expliquent tout, sans renvoyer au mode d'emploi (node --test tests/).
import test from 'node:test';
import assert from 'node:assert/strict';
import { LESSONS, keysIn } from '../js/lessons.js';
import { SCENARIOS } from '../js/scenarios.js';
import { fixedTexts } from '../js/paroles.js';
import { CAR_ITEMS } from '../js/car.js';

test('on n’envoie jamais l’élève au mode d’emploi', () => {
  const texts = [JSON.stringify(LESSONS), JSON.stringify(SCENARIOS), JSON.stringify(CAR_ITEMS), ...fixedTexts()];
  for (const t of texts) assert.doesNotMatch(t, /mode d[’']emploi|(?<!etalonnage-)manuel|notice|rubrique/i);
});

/** Touches écrites dans la consigne, dans l'ordre (chiffres compris) ; « TSD 4 » désigne un écran. */
const asked = (html) => [...html.matchAll(/<kbd(?: class="\w+" data-key="(\w+)")?>(.*?)<\/kbd>/g)].filter((m) => !/^TSD \d$/.test(m[2])).map((m) => m[1] || keysIn(m[2])[0]);

test('chaque exercice nomme toutes les touches à presser, chiffres compris, dans le bon ordre', () => {
  for (const L of LESSONS) for (const s of L.steps) {
    if (s.t !== 'task') continue;
    const id = `${L.id} / ${s.title}`, keys = s.show.flatMap((x) => x.k || (x.roll && /ROLL/.test(s.html) ? 'ROLL' : []));
    if (keys.includes('SWITCH')) { assert.match(s.html, /levier|interrupteur/, id); continue; }
    // passer d'un écran TSD au suivant répète la même touche : la consigne le dit en une ligne
    const want = s.g === 'moyenne' ? keys.filter((k, n) => k !== keys[n - 1] || k !== 'TSD') : keys;
    assert.deepEqual(asked(s.html), want, id);
  }
});

test('un exercice où la voiture roule dit d’appuyer sur Rouler', () => {
  for (const L of LESSONS) for (const s of L.steps) {
    if (s.t !== 'task') continue;
    const bench = {}, dev = { freeze() {}, setSwitch() {}, resetAll() {}, cal: [0, 0] };
    s.setup?.(dev, bench);
    if (s.show.some((x) => x.roll) && !bench.rolling) assert.match(s.html, />Rouler<\/kbd>/, `${L.id} / ${s.title}`);
  }
});
