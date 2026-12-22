// Service worker : la liste des fichiers mis en cache est complète, et la voix aussi.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';
import { allPhrases } from '../outils/phrases.mjs';
import { CLIPS } from '../js/voix.js';

const ROOT = new URL('..', import.meta.url).pathname;
const src = readFileSync(join(ROOT, 'sw.js'), 'utf8');
const ctx = { self: { addEventListener() {} } };
vm.runInNewContext(src + ';this.CORE = CORE;', ctx);
const { CORE } = ctx;
const walk = (d) => readdirSync(join(ROOT, d)).flatMap(f => statSync(join(ROOT, d, f)).isDirectory() ? walk(join(d, f)) : ['./' + join(d, f).replaceAll('\\', '/')]);

test('chaque fichier listé dans sw.js existe', () => {
  for (const f of CORE) if (f !== './') assert.ok(existsSync(join(ROOT, f)), `absent : ${f}`);
});

test('chaque fichier de l’app est mis en cache, une seule fois', () => {
  const all = ['js', 'css', 'icons', 'img', 'fonts'].flatMap(walk).filter(f => !/\/LICENSE[\w.-]*$/.test(f));
  assert.deepEqual(all.filter(f => !CORE.includes(f)), [], 'fichiers oubliés dans sw.js');
  assert.equal(new Set(CORE).size, CORE.length, 'doublons dans sw.js');
});

test('le premier chargement reste léger', () => {
  const size = CORE.filter(f => f !== './').reduce((n, f) => n + statSync(join(ROOT, f)).size, 0);
  assert.ok(size < 3e6, `CORE trop lourd pour une 4G faible : ${(size / 1e6).toFixed(1)} Mo`);
});

test('chaque phrase que l’app peut dire est enregistrée, et aucun enregistrement n’est orphelin', () => {
  const ids = allPhrases().map(([id]) => id), files = walk('voix').map(f => f.slice(7, -4));
  assert.deepEqual(ids.filter(id => !CLIPS.has(id)), [], 'phrases sans enregistrement : lancer outils/voix.py');
  assert.deepEqual([...CLIPS].sort(), files.sort(), 'js/voix.js et voix/ ne correspondent pas');
});
