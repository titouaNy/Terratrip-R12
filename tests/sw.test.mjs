// Service worker : la liste des fichiers mis en cache est complète et la 3D ne bloque pas l'app.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';

const ROOT = new URL('..', import.meta.url).pathname;
const src = readFileSync(join(ROOT, 'sw.js'), 'utf8');
const ctx = { self: { addEventListener() {} } };
vm.runInNewContext(src + ';this.CORE = CORE; this.EXTRA = EXTRA;', ctx);
const { CORE, EXTRA } = ctx;
const walk = (d) => readdirSync(join(ROOT, d)).flatMap(f => statSync(join(ROOT, d, f)).isDirectory() ? walk(join(d, f)) : ['./' + join(d, f).replaceAll('\\', '/')]);
const NOT_SERVED = /\/(LICENSE|CREDITS\.md)$/;

test('chaque fichier listé dans sw.js existe', () => {
  for (const f of [...CORE, ...EXTRA]) if (f !== './') assert.ok(existsSync(join(ROOT, f)), `absent : ${f}`);
});

test('chaque fichier de l’app est mis en cache, une seule fois', () => {
  const all = ['js', 'css', 'vendor', 'assets', 'icons', 'img'].flatMap(walk).filter(f => !NOT_SERVED.test(f));
  const listed = [...CORE, ...EXTRA];
  assert.deepEqual(all.filter(f => !listed.includes(f)), [], 'fichiers oubliés dans sw.js');
  assert.equal(new Set(listed).size, listed.length, 'doublons dans sw.js');
});

test('les modules JavaScript sont dans CORE, les ressources 3D lourdes dans EXTRA', () => {
  for (const f of [...CORE, ...EXTRA].filter(f => f.endsWith('.js'))) assert.ok(CORE.includes(f), `module hors de CORE : ${f}`);
  assert.ok(EXTRA.length > 0 && EXTRA.every(f => f.startsWith('./assets/3d/')));
  const size = CORE.filter(f => f !== './').reduce((n, f) => n + statSync(join(ROOT, f)).size, 0);
  assert.ok(size < 8e6, `CORE trop lourd pour une 4G faible : ${(size / 1e6).toFixed(1)} Mo`);
});
