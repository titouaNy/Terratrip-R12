// Service worker : l'app marche hors connexion après le premier chargement.
// En deux temps, pour qu'une connexion faible (4G au bivouac) ne fasse pas tout échouer :
// 1. CORE (l'app et ses images) est mis en cache à l'installation, d'un seul bloc ;
// 2. les phrases enregistrées de la voix (voix/*.mp3) sont complétées ensuite, fichier par fichier, à chaque ouverture
//    tant qu'il en manque. En attendant, elles sont lues en ligne, ou restent écrites à l'écran. Elles ont leur propre cache, gardé d'une version à l'autre.
const VERSION = 'cr12-v33';
const VOICE = 'cr12-voix-3'; // changer à chaque réenregistrement, même à texte identique
const CORE = [
  './', './index.html', './manifest.webmanifest', './css/bravette.css', './css/fx.css', './css/journee.css',
  './css/learn.css', './css/simple.css', './css/style.css', './css/theme.css', './fonts/atkinson-hyperlegible-next.woff2', './fonts/bricolage-grotesque.woff2',
  './fonts/imbue.woff2', './js/app.js', './js/arrivee.js', './js/art.js', './js/bravette.js', './js/car.js',
  './js/cine.js', './js/device-ui.js', './js/device.js', './js/display.js', './js/features.js', './js/fx.js',
  './js/guide.js', './js/icons.js', './js/lessons.js', './js/mastery.js', './js/paroles.js', './js/profiles.js',
  './js/scenarios.js', './js/scene.js', './js/sheets.js', './js/sim.js', './js/simview.js', './js/soleil.js',
  './js/sound.js', './js/storage.js', './js/trackview.js', './js/tulip.js', './js/ui.js', './js/voice.js',
  './js/voix.js', './js/world.js', './js/xp.js', './img/arrivee.webp', './img/auto-bivouac.webp', './img/auto-canyon.webp',
  './img/auto-piste.webp', './img/banniere.webp', './img/bivouac.webp', './img/canyon.webp', './img/capot.webp', './img/copilote.webp',
  './img/dune.webp', './img/horizon.webp', './img/matin.webp', './img/oasis.webp', './img/piste.webp', './icons/icon-192.png',
  './icons/icon-512.png', './icons/icon.svg', './icons/maskable-512.png',
];

// Télécharge les phrases absentes du cache, quatre à la fois ; un échec n'empêche pas les autres.
async function fillVoice(urls) {
  const cache = await caches.open(VOICE), wanted = new Set(urls.map((u) => new URL(u, self.location.href).href));
  const have = new Set();
  for (const k of await cache.keys()) if (wanted.has(k.url)) have.add(k.url); else await cache.delete(k);
  const todo = [...wanted].filter((u) => !have.has(u));
  let ok = have.size;
  const worker = async () => {
    for (let url; (url = todo.shift());) {
      try { const res = await fetch(url, { cache: 'reload' }); if (res.ok) { await cache.put(url, res); ok++; } } catch { todo.length = 0; /* hors connexion : la suite à la prochaine ouverture */ }
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
  return { ok, total: wanted.size };
}

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION && k !== VOICE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
// La page envoie la liste des phrases à chaque ouverture ; la réponse donne l'avancement.
self.addEventListener('message', (e) => {
  if (!e.data || e.data.type !== 'fill') return;
  e.waitUntil(fillVoice(e.data.urls).then((r) => { if (e.source) e.source.postMessage({ type: 'voice', ...r }); }));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (/\/voix\/\w+\.mp3$/.test(req.url)) { // une phrase ne change jamais : cache d'abord
    e.respondWith(caches.open(VOICE).then((c) => c.match(req.url).then((hit) => hit || fetch(req.url, { cache: 'reload' }).then((res) => { if (res.ok) c.put(req.url, res.clone()); return res; }))));
    return;
  }
  // réseau d'abord (version à jour), cache si hors connexion
  e.respondWith(
    fetch(req).then((res) => {
      if (res && res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then((hit) => hit || (req.mode === 'navigate' ? caches.match('./index.html') : Response.error())))
  );
});
