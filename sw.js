// Service worker : l'app marche hors connexion après le premier chargement.
// En deux temps, pour qu'une connexion faible (4G au bivouac) ne fasse pas tout échouer :
// 1. CORE (l'app, environ 3 Mo) est mis en cache à l'installation, d'un seul bloc ;
// 2. EXTRA (ciels, textures et modèles 3D, environ 45 Mo) est complété ensuite, fichier par fichier,
//    à chaque ouverture de l'app tant qu'il en manque. La vue 3D marche sans eux (couleurs unies).
const VERSION = 'cr12-v23';
const CORE = [
  './', './index.html', './manifest.webmanifest', './css/style.css', './css/fx.css', './css/learn.css', './css/simple.css', './js/app.js', './js/display.js', './js/xp.js', './js/device.js',
  './js/device-ui.js', './js/world.js', './js/sim.js', './js/simview.js', './js/scenarios.js', './js/tulip.js',
  './js/trackview.js', './js/icons.js', './js/lessons.js', './js/sheets.js', './js/storage.js', './js/profiles.js',
  './js/features.js', './js/ui.js', './js/fx.js', './js/mastery.js', './js/view3d.js', './js/sound.js',
  './js/gl3d.js', './vendor/three/three.module.js', './vendor/three/three.core.js',
  './vendor/three/addons/libs/meshopt_simplifier.module.js', './vendor/three/addons/modifiers/SimplifyModifier.js',
  './vendor/three/addons/loaders/GLTFLoader.js', './vendor/three/addons/loaders/HDRLoader.js',
  './vendor/three/addons/loaders/RGBELoader.js', './vendor/three/addons/objects/Sky.js',
  './vendor/three/addons/postprocessing/EffectComposer.js', './vendor/three/addons/postprocessing/MaskPass.js',
  './vendor/three/addons/postprocessing/OutputPass.js', './vendor/three/addons/postprocessing/Pass.js',
  './vendor/three/addons/postprocessing/RenderPass.js', './vendor/three/addons/postprocessing/ShaderPass.js',
  './vendor/three/addons/postprocessing/UnrealBloomPass.js', './vendor/three/addons/shaders/CopyShader.js',
  './vendor/three/addons/shaders/LuminosityHighPassShader.js', './vendor/three/addons/shaders/OutputShader.js',
  './vendor/three/addons/utils/BufferGeometryUtils.js', './vendor/three/addons/utils/SkeletonUtils.js',
  './js/car.js', './img/banniere.webp', './img/voiture.webp', './icons/icon.svg', './icons/icon-192.png', './icons/icon-512.png',
  './icons/maskable-512.png',
];
const EXTRA = [
  './assets/3d/hdri/goegap_2k.hdr', './assets/3d/hdri/rogland_clear_night_2k.hdr',
  './assets/3d/hdri/rogland_sunset_2k.hdr', './assets/3d/models/dead_quiver_trunk/dead_quiver_trunk.bin',
  './assets/3d/models/dead_quiver_trunk/dead_quiver_trunk.gltf',
  './assets/3d/models/dead_quiver_trunk/textures/dead_quiver_trunk_arm_1k.jpg',
  './assets/3d/models/dead_quiver_trunk/textures/dead_quiver_trunk_diff_1k.jpg',
  './assets/3d/models/dead_quiver_trunk/textures/dead_quiver_trunk_nor_gl_1k.jpg',
  './assets/3d/models/namaqualand_boulder_04/namaqualand_boulder_04.bin',
  './assets/3d/models/namaqualand_boulder_04/namaqualand_boulder_04.gltf',
  './assets/3d/models/namaqualand_boulder_04/textures/namaqualand_boulder_04_arm_1k.jpg',
  './assets/3d/models/namaqualand_boulder_04/textures/namaqualand_boulder_04_diff_1k.jpg',
  './assets/3d/models/namaqualand_boulder_04/textures/namaqualand_boulder_04_nor_gl_1k.jpg',
  './assets/3d/models/namaqualand_boulder_05/namaqualand_boulder_05.bin',
  './assets/3d/models/namaqualand_boulder_05/namaqualand_boulder_05.gltf',
  './assets/3d/models/namaqualand_boulder_05/textures/namaqualand_boulder_05_arm_1k.jpg',
  './assets/3d/models/namaqualand_boulder_05/textures/namaqualand_boulder_05_diff_1k.jpg',
  './assets/3d/models/namaqualand_boulder_05/textures/namaqualand_boulder_05_nor_gl_1k.jpg',
  './assets/3d/models/othonna_cerarioides/othonna_cerarioides.bin',
  './assets/3d/models/othonna_cerarioides/othonna_cerarioides.gltf',
  './assets/3d/models/othonna_cerarioides/textures/othonna_cerarioides_arm_1k.jpg',
  './assets/3d/models/othonna_cerarioides/textures/othonna_cerarioides_diff_1k.jpg',
  './assets/3d/models/othonna_cerarioides/textures/othonna_cerarioides_nor_gl_1k.jpg',
  './assets/3d/models/wild_rooibos_bush/textures/wild_rooibos_bush_arm_1k.jpg',
  './assets/3d/models/wild_rooibos_bush/textures/wild_rooibos_bush_diff_1k.jpg',
  './assets/3d/models/wild_rooibos_bush/textures/wild_rooibos_bush_nor_gl_1k.jpg',
  './assets/3d/models/wild_rooibos_bush/wild_rooibos_bush.bin',
  './assets/3d/models/wild_rooibos_bush/wild_rooibos_bush.gltf', './assets/3d/tex/aerial_sand_diff_2k.jpg',
  './assets/3d/tex/aerial_sand_nor_2k.jpg', './assets/3d/tex/aerial_sand_rough_2k.jpg',
  './assets/3d/tex/gravelly_sand_diff_1k.jpg', './assets/3d/tex/gravelly_sand_nor_1k.jpg',
  './assets/3d/tex/gravelly_sand_rough_1k.jpg',
];

// Télécharge les fichiers EXTRA absents du cache, un par un ; un échec n'empêche pas les autres.
async function fillExtra() {
  const cache = await caches.open(VERSION);
  let ok = 0;
  for (const url of EXTRA) {
    if (await cache.match(url)) { ok++; continue; }
    try {
      const res = await fetch(url, { cache: 'no-cache' });
      if (res.ok) { await cache.put(url, res); ok++; }
    } catch { /* hors connexion ou coupure : on réessaiera à la prochaine ouverture */ }
  }
  return { ok, total: EXTRA.length };
}

// Reprend dans le nouveau cache les fichiers EXTRA déjà téléchargés par une version précédente.
async function carryOver() {
  const cache = await caches.open(VERSION);
  for (const k of await caches.keys()) {
    if (k === VERSION || !k.startsWith('cr12-')) continue;
    const old = await caches.open(k);
    for (const url of EXTRA) {
      if (await cache.match(url)) continue;
      const hit = await old.match(url);
      if (hit) await cache.put(url, hit);
    }
  }
}

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(CORE)).then(carryOver).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
// La page demande « fill » à chaque ouverture ; la réponse donne l'avancement de la 3D.
self.addEventListener('message', (e) => {
  if (e.data !== 'fill') return;
  e.waitUntil(fillExtra().then((r) => { if (e.source) e.source.postMessage({ type: 'extra', ...r }); }));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  // réseau d'abord (version à jour), cache si hors connexion
  e.respondWith(
    fetch(req).then((res) => {
      if (res && res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then((hit) => hit || (req.mode === 'navigate' ? caches.match('./index.html') : Response.error())))
  );
});
