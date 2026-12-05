// Affichage : mode simple activé par défaut, taille du texte enregistrée et bornée.
import test from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage = { getItem: (k) => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
const { isSimple, setSimple, textSize, setTextSize, nextTextSize, displayPanel } = await import('../js/display.js');

test('premier lancement : mode simple et texte « Grand »', () => {
  mem.clear();
  assert.equal(isSimple(), true);
  assert.equal(textSize(), 2);
});

test('le choix du mode est enregistré', () => {
  mem.clear();
  setSimple(false); assert.equal(isSimple(), false);
  setSimple(true); assert.equal(isSimple(), true);
});

test('taille du texte : bornée de 1 à 3, le bouton fait le tour', () => {
  mem.clear();
  setTextSize(9); assert.equal(textSize(), 3);
  setTextSize(0); assert.equal(textSize(), 2);
  setTextSize(1); nextTextSize(); assert.equal(textSize(), 2);
  nextTextSize(); assert.equal(textSize(), 3);
  nextTextSize(); assert.equal(textSize(), 1);
});

test('le bloc Affichage indique le choix en cours aux lecteurs d’écran', () => {
  mem.clear(); setTextSize(3); setSimple(false);
  const h = displayPanel();
  assert.match(h, /data-ts="3" aria-pressed="true"/);
  assert.match(h, /data-simple="0" aria-pressed="true"/);
  assert.match(h, /data-simple="1" aria-pressed="false"/);
});
