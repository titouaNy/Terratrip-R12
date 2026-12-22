import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { setImmediate as tick } from 'node:timers/promises';
import { store } from '../js/storage.js';

let player;
globalThis.Audio = class {
  constructor() { player = this; }
  paused = true;
  played = [];
  stops = 0;
  async play() { this.paused = false; this.played.push(this.src); }
  pause() { this.paused = true; this.stops++; this.onpause?.(); }
  finish() { this.paused = true; this.onended(); }
};
const synth = {
  getVoices: () => [{ lang: 'fr-FR', name: 'Locale', localService: true }],
  speak(u) { this.active = u; },
  cancel() { this.active = null; },
};
globalThis.window = { speechSynthesis: synth, addEventListener() {} };
globalThis.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
const fetchClip = async url => ({ ok: true, blob: async () => url });
globalThis.fetch = fetchClip;
URL.createObjectURL = url => url;
const { say, resetVoice, stopVoice, isSpeaking, clipId } = await import('../js/voice.js');
const src = p => 'voix/' + clipId(p) + '.mp3';
const a = 'Voix activée. Je te guide.', b = 'Réussi.', c = 'À droite.';
const prefs = store.prefs;

afterEach(() => {
  stopVoice();
  player.played = [];
  player.stops = 0;
  store.prefs = prefs;
  globalThis.fetch = fetchClip;
});

test('un changement de page laisse finir le MP3 et abandonne la suite et les rappels de la page quittée', async () => {
  const marks = [];
  let ended = false;
  const old = say([a, b], { onSeg: i => marks.push(i), onEnd: () => { ended = true; } });
  await tick();
  resetVoice();
  const fresh = say(c);
  assert.equal(player.stops, 0);
  assert.deepEqual(player.played, [src(a)]);
  assert.deepEqual(marks, [0, -1]);
  player.finish();
  assert.equal(await old, false);
  await tick();
  assert.deepEqual(player.played, [src(a), src(c)]);
  assert.equal(ended, false);
  assert.equal(isSpeaking(), true);
  player.finish();
  assert.equal(await fresh, true);
  assert.equal(isSpeaking(), false);
});

test('plusieurs clics Suivant ne créent pas de file de consignes périmées', async () => {
  const first = say(a);
  await tick();
  const skipped = say(b);
  const last = say(c);
  assert.equal(await skipped, false);
  assert.equal(player.stops, 0);
  player.finish();
  await first;
  await tick();
  assert.deepEqual(player.played, [src(a), src(c)]);
  player.finish();
  assert.equal(await last, true);
});

test('Arrêter interrompt le MP3 et supprime aussi celui en attente', async () => {
  const first = say(a);
  await tick();
  const next = say(b);
  stopVoice();
  assert.deepEqual(await Promise.all([first, next]), [false, false]);
  assert.equal(player.stops, 1);
  assert.equal(isSpeaking(), false);
  assert.deepEqual(player.played, [src(a)]);
});

test('une alerte urgente remplace la lecture, même si une ancienne fin arrive en retard', async () => {
  say(a);
  await tick();
  const oldEnd = player.onended;
  const alert = say(c, { interrupt: true, keep: true });
  await tick();
  oldEnd();
  assert.equal(player.stops, 1);
  assert.deepEqual(player.played, [src(a), src(c)]);
  assert.equal(isSpeaking(), true);
  player.finish();
  assert.equal(await alert, true);
});

test('un chargement ancien ne redémarre pas après la navigation', async () => {
  let release;
  globalThis.fetch = url => new Promise(resolve => { release = () => resolve(fetchClip(url)); });
  const old = say('À gauche.');
  resetVoice();
  globalThis.fetch = fetchClip;
  const current = say(b);
  release();
  await tick();
  assert.equal(await old, false);
  assert.deepEqual(player.played, [src(b)]);
  player.finish();
  assert.equal(await current, true);
});

test('une erreur de décodage débloque la consigne suivante', async () => {
  say(a);
  await tick();
  const current = say(b);
  player.onerror();
  await tick();
  assert.deepEqual(player.played, [src(a), src(b)]);
  player.finish();
  assert.equal(await current, true);
});

test('la voix de l’appareil finit la phrase en cours sans lire la suite de l’ancienne page', async () => {
  store.prefs = () => ({ voiceName: 'Locale' });
  const old = say('Bonjour. Ancienne page.');
  await new Promise(resolve => setTimeout(resolve, 95));
  resetVoice();
  const fresh = say('Nouvelle page.');
  assert.equal(synth.active.text, 'Bonjour.');
  synth.active.onend();
  await old;
  await new Promise(resolve => setTimeout(resolve, 95));
  assert.equal(synth.active.text, 'Nouvelle page.');
  synth.active.onend();
  assert.equal(await fresh, true);
});
