// Service worker : la liste des fichiers mis en cache est complète, et la voix aussi.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { allPhrases } from '../outils/phrases.mjs';
import { clipId } from '../js/voice.js';
import { CLIPS } from '../js/voix.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const src = readFileSync(join(ROOT, 'sw.js'), 'utf8');
const ctx = { self: { addEventListener() {} } };
vm.runInNewContext(src + ';this.CORE = CORE; this.PISTE = PISTE;', ctx);
const { CORE, PISTE } = ctx, LISTED = [...CORE, ...PISTE];
const walk = (d) => readdirSync(join(ROOT, d)).flatMap(f => statSync(join(ROOT, d, f)).isDirectory() ? walk(join(d, f)) : ['./' + join(d, f).replaceAll('\\', '/')]);

test('chaque fichier listé dans sw.js existe', () => {
  for (const f of LISTED) if (f !== './') assert.ok(existsSync(join(ROOT, f)), `absent : ${f}`);
});

test('chaque fichier de l’app est mis en cache, une seule fois', () => {
  const all = ['js', 'css', 'icons', 'img', 'fonts'].flatMap(walk).filter(f => !/\/LICENSE[\w.-]*$/.test(f));
  assert.deepEqual(all.filter(f => !LISTED.includes(f)), [], 'fichiers oubliés dans sw.js');
  assert.equal(new Set(LISTED).size, LISTED.length, 'doublons dans sw.js');
});

test('le premier chargement reste léger', () => {
  const size = CORE.filter(f => f !== './').reduce((n, f) => n + statSync(join(ROOT, f)).size, 0);
  assert.ok(size < 3e6, `CORE trop lourd pour une 4G faible : ${(size / 1e6).toFixed(1)} Mo`);
  assert.ok(PISTE.reduce((n, f) => n + statSync(join(ROOT, f)).size, 0) < 4e6, 'photos de la route trop lourdes');
});

test('chaque phrase que l’app peut dire est enregistrée, et aucun enregistrement n’est orphelin', () => {
  const ids = allPhrases().map(clipId).sort();
  assert.equal(new Set(ids).size, ids.length, 'deux phrases ont le même identifiant');
  assert.deepEqual(ids, [...CLIPS].sort(), 'phrases manquantes ou orphelines dans js/voix.js');
  const files = walk('voix').filter(f => f.endsWith('.mp3'));
  assert.deepEqual(ids.map(id => './voix/' + id + '.mp3').sort(), files.sort(), 'js/voix.js et voix/ ne correspondent pas');
  const sizes = files.map(f => statSync(join(ROOT, f)).size);
  assert.ok(sizes.every(n => n > 0), 'enregistrement vide');
  assert.ok(sizes.reduce((a, b) => a + b, 0) <= 20e6, 'la voix dépasse 20 Mo');
});
